// Conexión a MongoDB Atlas. Se conecta una sola vez y se reutiliza.
const { MongoClient } = require('mongodb');

let cliente = null;
let base = null;

// Conecta con MongoDB (una sola vez)
async function conectarMongo() {
  if (!base) {
    if (!process.env.MONGO_URI) throw new Error('Falta MONGO_URI en el archivo .env');
    cliente = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await cliente.connect();
    base = cliente.db(process.env.MONGO_BASE);
  }
  return base;
}

// Colecciones del diseño (sección 9 del informe):
//  - formularios: las preguntas extra que cada emergencia hace al postular
//  - respuestas:  lo que contestó cada voluntario en ese formulario
//  - auditoria:   eventos de seguridad (inicios de sesión, accesos denegados...)
async function formularios() {
  return (await conectarMongo()).collection('formularios');
}

// Colección de respuestas de los voluntarios
async function respuestas() {
  return (await conectarMongo()).collection('respuestas');
}

// Colección de auditoría (eventos de seguridad)
async function auditoria() {
  return (await conectarMongo()).collection('auditoria');
}

// Lee de MongoDB sin botar la página: si Mongo no responde, devuelve "porDefecto".
// Así, aunque falle Atlas, la página sigue mostrando los datos de MySQL.
async function leerMongo(consulta, porDefecto) {
  try {
    return await consulta();
  } catch (error) {
    console.error('MongoDB no disponible:', error.message);
    return porDefecto;
  }
}

// Prueba si MongoDB responde
async function probarMongo() {
  const db = await conectarMongo();
  const respuesta = await db.command({ ping: 1 });
  return respuesta.ok === 1;
}

// Cierra la conexión con MongoDB
async function cerrarMongo() {
  if (cliente) await cliente.close();
  cliente = null;
  base = null;
}

module.exports = { conectarMongo, formularios, respuestas, auditoria, leerMongo, probarMongo, cerrarMongo };
