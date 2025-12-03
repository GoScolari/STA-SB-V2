/**
 * Script para crear usuarios de prueba con diferentes roles
 */
const SecurityUtils = require('./src/utils/security');

async function createTestUsers() {
  console.log('🔐 Generando hashes para usuarios de prueba...\n');

  // Usuario Administrador
  const adminPassword = 'Admin123!';
  const adminHash = await SecurityUtils.hashPassword(adminPassword);
  console.log('1️⃣ ADMINISTRADOR');
  console.log('   Email: admin@telemetria.cl');
  console.log('   Password:', adminPassword);
  console.log('   Hash:', adminHash);
  console.log('');

  // Usuario Visualizador
  const visualPassword = 'Visual123!';
  const visualHash = await SecurityUtils.hashPassword(visualPassword);
  console.log('2️⃣ VISUALIZADOR');
  console.log('   Email: visualizador@telemetria.cl');
  console.log('   Password:', visualPassword);
  console.log('   Hash:', visualHash);
  console.log('');

  // Generar SQL
  console.log('📋 Ejecuta este SQL en tu base de datos:');
  console.log('='.repeat(80));
  console.log(`
-- Crear usuario ADMINISTRADOR
INSERT INTO usuario (nombre_usuario, email, password, id_rol, activo, fecha_creacion)
VALUES (
  'admin',
  'admin@telemetria.cl',
  '${adminHash}',
  (SELECT id_rol FROM rol WHERE nombre_rol = 'administrador'),
  true,
  CURRENT_TIMESTAMP
);

-- Crear usuario VISUALIZADOR
INSERT INTO usuario (nombre_usuario, email, password, id_rol, activo, fecha_creacion)
VALUES (
  'visualizador',
  'visualizador@telemetria.cl',
  '${visualHash}',
  (SELECT id_rol FROM rol WHERE nombre_rol = 'visualizador'),
  true,
  CURRENT_TIMESTAMP
);

-- Verificar usuarios creados
SELECT u.id_usuario, u.nombre_usuario, u.email, r.nombre_rol
FROM usuario u
LEFT JOIN rol r ON u.id_rol = r.id_rol
ORDER BY u.id_usuario;
  `);
  console.log('='.repeat(80));

  console.log('\n✅ Después de ejecutar el SQL, podrás hacer login con:');
  console.log('');
  console.log('👤 OPERADOR (ya existe):');
  console.log('   Email: operador1@telemetria.cl');
  console.log('   Password: Operador123!');
  console.log('   Permisos: 6 (ver, controlar, reportes)');
  console.log('');
  console.log('👑 ADMINISTRADOR (nuevo):');
  console.log('   Email: admin@telemetria.cl');
  console.log('   Password:', adminPassword);
  console.log('   Permisos: 16 (TODOS)');
  console.log('');
  console.log('👁️  VISUALIZADOR (nuevo):');
  console.log('   Email: visualizador@telemetria.cl');
  console.log('   Password:', visualPassword);
  console.log('   Permisos: 2 (solo ver)');
  console.log('');
}

createTestUsers().catch(console.error);
