const mqtt = require("mqtt");
require("dotenv").config();

const client = mqtt.connect(process.env.MQTT_HOST, {
  username: process.env.MQTT_USER,
  password: process.env.MQTT_PASSWORD,
});

client.on("connect", () => {
  console.log("✅ Conectado al broker MQTT");
});

client.on("error", (err) => {
  console.error("❌ Error MQTT:", err.message);
});

module.exports = client;
