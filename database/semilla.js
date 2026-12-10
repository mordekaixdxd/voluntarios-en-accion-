// Limpia MongoDB (formularios, respuestas y auditoría) y crea sus índices. Se corre con: npm run semilla
// Si se cargó database/datos_prueba.sql, también agrega formularios y respuestas de ejemplo.
require('../src/utils/cargarConfig');
const { pool } = require('../src/db/mysql');
const { conectarMongo, formularios, respuestas, auditoria, cerrarMongo } = require('../src/db/mongo');
// Preguntas extra de las emergencias activas de database/datos_prueba.sql
const FORMULARIOS = {
  1001: [
    { clave: 'pregunta_1', texto: '¿Has participado antes en un incendio forestal?', tipo: 'si_no', obligatoria: true },
    { clave: 'pregunta_2', texto: '¿Tienes zapatos de seguridad propios?', tipo: 'si_no', obligatoria: true },
    { clave: 'pregunta_3', texto: 'Talla de chaleco', tipo: 'opcion', opciones: ['S', 'M', 'L', 'XL'], obligatoria: false }
  ],
  1003: [
    { clave: 'pregunta_1', texto: '¿Tienes curso de manipulación de alimentos?', tipo: 'si_no', obligatoria: false },
    { clave: 'pregunta_2', texto: 'Comentario para el encargado', tipo: 'texto', obligatoria: false }
  ],
  1005: [
    { clave: 'pregunta_1', texto: '¿Tienes experiencia trabajando con familias en crisis?', tipo: 'si_no', obligatoria: true }
  ]
};
// [id_postulacion, id_voluntario, id_emergencia, respuestas]
const RESPUESTAS = [
  [1001, 1, 1001, { pregunta_1: 'No', pregunta_2: 'Sí', pregunta_3: 'M' }],
  [1002, 4, 1001, { pregunta_1: 'Sí', pregunta_2: 'Sí', pregunta_3: 'L' }],
  [1003, 1002, 1001, { pregunta_1: 'Sí', pregunta_2: 'Sí', pregunta_3: 'L' }],
  [1005, 1006, 1001, { pregunta_1: 'No', pregunta_2: 'No', pregunta_3: 'XL' }],
  [1006, 1003, 1001, { pregunta_1: 'No', pregunta_2: 'Sí', pregunta_3: 'S' }],
  [1009, 1005, 1003, { pregunta_1: 'Sí', pregunta_2: 'Puedo llegar desde las 10:00' }],
  [1010, 1007, 1003, { pregunta_1: 'No' }],
  [1012, 1001, 1005, { pregunta_1: 'Sí' }],
  [1015, 3, 1005, { pregunta_1: 'Sí' }]
];
// Función principal: limpia MongoDB, crea los índices y (si hay datos de prueba) agrega los formularios
async function main() {
  await conectarMongo();
  const colForm = await formularios();
  const colResp = await respuestas();
  const colAud = await auditoria();
  await colForm.deleteMany({});
  await colResp.deleteMany({});
  await colAud.deleteMany({});
  await colForm.createIndex({ id_emergencia: 1 }, { unique: true });
  await colResp.createIndex({ id_postulacion: 1 }, { unique: true });
  await colResp.createIndex({ id_emergencia: 1 });
  await colAud.createIndex({ id_usuario: 1, fecha: -1 });
  await colAud.createIndex({ evento: 1, fecha: -1 });

  // Solo si se cargaron los datos de prueba (database/datos_prueba.sql)
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM emergencia WHERE id_emergencia = 1001');
  if (!total) {
    console.log('MongoDB limpio: sin formularios, respuestas ni auditoría (índices creados).');
    return;
  }
  for (const [idEmergencia, preguntas] of Object.entries(FORMULARIOS)) {
    const r = await colForm.insertOne({ id_emergencia: Number(idEmergencia), preguntas, fecha_creacion: new Date() });
    await pool.query('UPDATE emergencia SET id_formulario = ? WHERE id_emergencia = ?', [r.insertedId.toString(), idEmergencia]);
  }
  for (const [id_postulacion, id_voluntario, id_emergencia, valores] of RESPUESTAS) {
    const r = await colResp.insertOne({ id_postulacion, id_voluntario, id_emergencia, respuestas: valores, fecha: new Date() });
    await pool.query('UPDATE postulacion SET id_respuesta = ? WHERE id_postulacion = ?', [r.insertedId.toString(), id_postulacion]);
  }
  console.log(`MongoDB listo: ${Object.keys(FORMULARIOS).length} formularios, ${RESPUESTAS.length} respuestas e índices.`);
  console.log('Cuentas de prueba (contraseña 12345678): camila.valenzuela@correo.cl, contacto@ayudamaipo.cl,');
  console.log('coordinacion@ayudamaipo.cl, terreno@ayudamaipo.cl, jjvv.losaromos@correo.cl, admin@voluntariosenaccion.cl');
}
main()
  .catch((error) => {
    console.error('Error al cargar MongoDB:', error.message);
    console.error('Revisa MONGO_URI en .env y que tu IP esté en Network Access de Atlas.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
    await cerrarMongo();
  });
