/**
 * ================================================
 * SIMULADOR DE 30 ESTACIONES DE TELEMETRÍA
 * Sistema STA-SB - San Javier
 * ================================================
 *
 * Este simulador genera datos realistas para 30 estaciones
 * distribuidas y publica vía MQTT
 */

const mqtt = require("mqtt");
const { InfluxDB, Point } = require("@influxdata/influxdb-client");
require("dotenv").config();

// Configuración
const MQTT_HOST = process.env.MQTT_HOST || "mqtt://3.148.106.128:1883";
const NUM_ESTACIONES = 30;
const INTERVALO_LECTURA = 5 * 60 * 1000; // 5 minutos (cumplimiento DGA)

// Conectar MQTT
const mqttClient = mqtt.connect(MQTT_HOST, {
  username: process.env.MQTT_USER,
  password: process.env.MQTT_PASSWORD,
});

// Configurar InfluxDB (opcional)
const influxDB = new InfluxDB({
  url: process.env.INFLUX_URL,
  token: process.env.INFLUX_TOKEN,
});

const writeApi = influxDB.getWriteApi(
  process.env.INFLUX_ORG,
  process.env.INFLUX_BUCKET
);

// Tipos de sensores según documento
const TIPOS_SENSORES = ["nivel_agua", "temperatura", "caudal", "presion"];

// Rangos realistas por tipo de sensor
const RANGOS_SENSORES = {
  nivel_agua: { min: 10, max: 200, unidad: "cm", normal: [50, 150] },
  temperatura: { min: 5, max: 35, unidad: "°C", normal: [15, 25] },
  caudal: { min: 0, max: 100, unidad: "L/s", normal: [20, 80] },
  presion: { min: 0.5, max: 8, unidad: "bar", normal: [2, 6] },
};

// Estado de las estaciones
const estaciones = [];

/**
 * Inicializar estaciones
 */
function inicializarEstaciones() {
  console.log(`\n🏭 Inicializando ${NUM_ESTACIONES} estaciones...\n`);

  for (let i = 1; i <= NUM_ESTACIONES; i++) {
    const estacion = {
      id: i,
      nombre: `EST-${String(i).padStart(3, "0")}`,
      sensores: {},
      estado: "operativo",
      heartbeat: 0,
    };

    // Inicializar sensores
    TIPOS_SENSORES.forEach((tipo) => {
      const rango = RANGOS_SENSORES[tipo];
      estacion.sensores[tipo] = {
        valor: generarValorAleatorio(rango.normal[0], rango.normal[1]),
        rango,
        anomalia: false,
      };
    });

    estaciones.push(estacion);
    console.log(`✅ Estación ${estacion.nombre} inicializada`);
  }

  console.log(`\n✨ ${NUM_ESTACIONES} estaciones listas\n`);
}

/**
 * Generar valor aleatorio con distribución normal
 */
function generarValorAleatorio(min, max) {
  // Usar distribución normal simple
  const media = (min + max) / 2;
  const desviacion = (max - min) / 6;

  let u = 0,
    v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();

  const valor = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  const resultado = media + desviacion * valor;

  return Math.max(min, Math.min(max, parseFloat(resultado.toFixed(2))));
}

/**
 * Simular lectura de sensores
 */
function simularLecturaSensores(estacion) {
  const timestamp = new Date();
  const lecturas = [];

  TIPOS_SENSORES.forEach((tipo) => {
    const sensor = estacion.sensores[tipo];
    const rango = sensor.rango;

    // 95% de las veces, valor normal
    // 5% de las veces, posible anomalía
    let valor;
    if (Math.random() < 0.95) {
      valor = generarValorAleatorio(rango.normal[0], rango.normal[1]);
      sensor.anomalia = false;
    } else {
      // Generar anomalía
      if (Math.random() < 0.5) {
        valor = generarValorAleatorio(rango.min, rango.normal[0]); // Bajo
      } else {
        valor = generarValorAleatorio(rango.normal[1], rango.max); // Alto
      }
      sensor.anomalia = true;
    }

    sensor.valor = valor;

    lecturas.push({
      tipo,
      valor,
      unidad: rango.unidad,
      timestamp,
    });
  });

  return lecturas;
}

/**
 * Publicar lecturas vía MQTT
 */
function publicarLecturasMQTT(estacion, lecturas) {
  lecturas.forEach((lectura) => {
    const topic = `telemetria/estacion${estacion.id}/sensores/${lectura.tipo}`;

    const mensaje = {
      estacion_id: estacion.id,
      tipo_sensor: lectura.tipo,
      valor: lectura.valor,
      unidad: lectura.unidad,
      timestamp: lectura.timestamp.toISOString(),
      calidad: "excelente",
      estado_sensor: "operativo",
    };

    mqttClient.publish(topic, JSON.stringify(mensaje), { qos: 1 });
  });
}

/**
 * Escribir lecturas a InfluxDB
 */
function escribirInfluxDB(estacion, lecturas) {
  try {
    lecturas.forEach((lectura) => {
      const point = new Point("datos_sensor")
        .tag("estacion_id", estacion.id.toString())
        .tag("tipo_sensor", lectura.tipo)
        .floatField("valor", lectura.valor)
        .stringField("unidad", lectura.unidad)
        .timestamp(lectura.timestamp);

      writeApi.writePoint(point);
    });
  } catch (error) {
    console.error(`❌ Error escribiendo a InfluxDB: ${error.message}`);
  }
}

/**
 * Enviar heartbeat
 */
function enviarHeartbeat(estacion) {
  const topic = `telemetria/estacion${estacion.id}/sistema/heartbeat`;

  const mensaje = {
    estacion_id: estacion.id,
    estado: estacion.estado,
    timestamp: new Date().toISOString(),
    uptime: estacion.heartbeat++,
  };

  mqttClient.publish(topic, JSON.stringify(mensaje), { qos: 1 });
}

/**
 * Procesar una estación
 */
function procesarEstacion(estacion) {
  // Simular lecturas
  const lecturas = simularLecturaSensores(estacion);

  // Publicar vía MQTT
  publicarLecturasMQTT(estacion, lecturas);

  // Escribir a InfluxDB
  if (process.env.INFLUX_URL) {
    escribirInfluxDB(estacion, lecturas);
  }

  // Heartbeat cada 10 lecturas
  if (estacion.heartbeat % 10 === 0) {
    enviarHeartbeat(estacion);
  }

  estacion.heartbeat++;
}

/**
 * Ciclo principal de simulación
 */
function iniciarSimulacion() {
  console.log("\n🚀 Iniciando simulación...");
  console.log(`📊 Intervalo de lectura: ${INTERVALO_LECTURA / 1000} segundos`);
  console.log(`🔄 Cumpliendo Art. 5 DGA: Lectura cada 5 minutos\n`);

  setInterval(() => {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`\n⏰ [${timestamp}] Ciclo de lecturas iniciado`);

    estaciones.forEach((estacion) => {
      procesarEstacion(estacion);

      // Log de estado con anomalías
      const anomalias = TIPOS_SENSORES.filter(
        (tipo) => estacion.sensores[tipo].anomalia
      );

      if (anomalias.length > 0) {
        console.log(
          `⚠️  ${estacion.nombre}: Anomalía detectada en ${anomalias.join(", ")}`
        );
      } else {
        console.log(`✅ ${estacion.nombre}: Operando normalmente`);
      }
    });

    console.log(`\n✨ Ciclo completado - ${estaciones.length} estaciones procesadas`);
  }, INTERVALO_LECTURA);
}

/**
 * Main
 */
mqttClient.on("connect", () => {
  console.log("\n✅ Conectado al broker MQTT");

  // Inicializar estaciones
  inicializarEstaciones();

  // Iniciar simulación
  iniciarSimulacion();
});

mqttClient.on("error", (error) => {
  console.error(`❌ Error MQTT: ${error.message}`);
});

// Manejar cierre
process.on("SIGINT", async () => {
  console.log("\n\n🛑 Deteniendo simulador...");

  if (writeApi) {
    await writeApi.flush();
    await writeApi.close();
  }

  mqttClient.end();
  process.exit(0);
});

console.log("================================================");
console.log("  SIMULADOR DE TELEMETRÍA - SISTEMA STA-SB");
console.log("  Sistema de Riego San Javier");
console.log("================================================");
