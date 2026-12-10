// Limpia MongoDB (formularios, respuestas y auditoría) y crea sus índices. Se corre con: npm run semilla
// Si en MySQL están los datos de prueba (datos_prueba.sql), también agrega sus formularios y respuestas.
require('dotenv').config();
const { pool } = require('../src/db/mysql');
const { conectarMongo, formularios, respuestas, auditoria, cerrarMongo } = require('../src/db/mongo');
const FORMULARIOS = {
  1: [
    { clave: 'experiencia_incendios', texto: '¿Has participado antes en un incendio forestal?', tipo: 'si_no', obligatoria: true },
    { clave: 'zapatos_seguridad', texto: '¿Tienes zapatos de seguridad propios?', tipo: 'si_no', obligatoria: true },
    { clave: 'talla_chaleco', texto: 'Talla de chaleco', tipo: 'opcion', opciones: ['S', 'M', 'L', 'XL'], obligatoria: false }
  ],
  2: [
    { clave: 'botas_agua', texto: '¿Tienes botas de agua?', tipo: 'si_no', obligatoria: true },
    { clave: 'comentario', texto: 'Comentario para el encargado', tipo: 'texto', obligatoria: false }
  ],
  3: [
    { clave: 'manipulacion_alimentos', texto: '¿Tienes curso de manipulación de alimentos?', tipo: 'si_no', obligatoria: false }
  ]
};
const RESPUESTAS = [
  [1, 1, 1, { experiencia_incendios: 'No', zapatos_seguridad: 'Sí', talla_chaleco: 'M' }],
  [5, 2, 1, { experiencia_incendios: 'Sí', zapatos_seguridad: 'Sí', talla_chaleco: 'L' }],
  [6, 2, 1, { experiencia_incendios: 'Sí', zapatos_seguridad: 'Sí', talla_chaleco: 'L' }],
  [7, 3, 1, { experiencia_incendios: 'No', zapatos_seguridad: 'No', talla_chaleco: 'S' }],
  [8, 4, 1, { experiencia_incendios: 'Sí', zapatos_seguridad: 'Sí', talla_chaleco: 'XL' }],
  [10, 5, 1, { experiencia_incendios: 'No', zapatos_seguridad: 'No', talla_chaleco: 'M' }],
  [2, 1, 2, { botas_agua: 'Sí', comentario: 'Puedo llegar desde las 10:00' }],
  [9, 4, 2, { botas_agua: 'Sí' }],
  [3, 1, 3, { manipulacion_alimentos: 'No' }],
  [12, 5, 3, { manipulacion_alimentos: 'Sí' }]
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

  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM postulacion');
  if (total < 12) {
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
  console.log('MongoDB listo: 3 formularios, 10 respuestas e índices.');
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
