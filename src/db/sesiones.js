// Guarda las sesiones en MySQL: no se pierden al reiniciar el servidor.
const session = require('express-session');
const { pool } = require('./mysql');

const SQL_TABLA = `CREATE TABLE IF NOT EXISTS sesion(
  id_sesion VARCHAR(128) PRIMARY KEY,
  datos     TEXT NOT NULL,
  expira    DATETIME NOT NULL,
  INDEX (expira)
)`;

// Segundos que le quedan a la sesión
function segundosRestantes(datos) {
  const expira = datos && datos.cookie && datos.cookie.expires;
  const ms = expira ? new Date(expira).getTime() - Date.now() : 1000 * 60 * 60 * 2;
  return Math.max(1, Math.round(ms / 1000));
}

class AlmacenSesiones extends session.Store {
  // Cada una hora borra las sesiones vencidas
  constructor() {
    super();
    setInterval(() => {
      pool.query('DELETE FROM sesion WHERE expira < NOW()').catch(() => {});
    }, 60 * 60 * 1000).unref();
  }

  // Busca una sesión
  get(id, listo) {
    pool.query('SELECT datos FROM sesion WHERE id_sesion = ? AND expira > NOW()', [id])
      .then(([filas]) => listo(null, filas[0] ? JSON.parse(filas[0].datos) : null))
      .catch(listo);
  }

  // Guarda o actualiza una sesión
  set(id, datos, listo = () => {}) {
    pool.query(
      `INSERT INTO sesion(id_sesion, datos, expira) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))
       ON DUPLICATE KEY UPDATE datos = VALUES(datos), expira = VALUES(expira)`,
      [id, JSON.stringify(datos), segundosRestantes(datos)]
    ).then(() => listo(null)).catch(listo);
  }

  // Alarga el tiempo de la sesión
  touch(id, datos, listo = () => {}) {
    pool.query('UPDATE sesion SET expira = DATE_ADD(NOW(), INTERVAL ? SECOND) WHERE id_sesion = ?', [segundosRestantes(datos), id])
      .then(() => listo(null)).catch(listo);
  }

  // Borra una sesión (cerrar sesión)
  destroy(id, listo = () => {}) {
    pool.query('DELETE FROM sesion WHERE id_sesion = ?', [id]).then(() => listo(null)).catch(listo);
  }
}

// Crea la tabla de sesiones si no existe
async function crearTablaSesiones() {
  try {
    await pool.query('SELECT 1 FROM sesion LIMIT 1');
  } catch (error) {
    await pool.query(SQL_TABLA);
  }
}

module.exports = { AlmacenSesiones, crearTablaSesiones };
