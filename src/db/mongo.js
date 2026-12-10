// Conexión a MongoDB Atlas. Se conecta una sola vez y se reutiliza.
const { MongoClient } = require('mongodb');

let cliente = null;
let base = null;
let conectando = null;   // conexión en curso (para no abrir varias a la vez)
let ultimoFallo = 0;     // cuándo falló la última vez
const ESPERA_REINTENTO = 30 * 1000; // si Atlas no respondió, se reintenta a los 30 segundos

// Conecta con MongoDB (una sola vez)
async function conectarMongo() {
  if (base) return base;
  if (!process.env.MONGO_URI) throw new Error('Falta MONGO_URI en la configuración');
  // Si falló hace poco, responde altiro en vez de hacer esperar a la página
  if (Date.now() - ultimoFallo < ESPERA_REINTENTO) throw new Error('MongoDB no responde (se reintentará en unos segundos)');
  if (!conectando) {
    conectando = (async () => {
      const nuevo = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      try {
        await nuevo.connect();
        cliente = nuevo;
        base = nuevo.db(process.env.MONGO_BASE);
        return base;
      } catch (error) {
        ultimoFallo = Date.now();
        await nuevo.close().catch(() => {});
        throw error;
      } finally {
        conectando = null;
      }
    })();
  }
  return conectando;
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
