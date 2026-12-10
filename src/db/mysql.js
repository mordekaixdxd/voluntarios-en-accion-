// Conexión a MySQL con un "pool": un grupo de conexiones que se reutilizan.
// Así no se abre una conexión nueva en cada consulta.
const mysql = require('mysql2/promise');

// Zona horaria de la página: las fechas que escribe la gente son hora de Chile
const ZONA_HORARIA = 'America/Santiago';

// Diferencia con UTC en Chile ahora mismo, ej: "-03:00" (cambia con el horario de verano)
function desfaseChile(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA_HORARIA, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(fecha).reduce((obj, p) => ({ ...obj, [p.type]: p.value }), {});
  const comoUtc = Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour, partes.minute, partes.second);
  const minutos = Math.round((comoUtc - Math.floor(fecha.getTime() / 1000) * 1000) / 60000);
  const signo = minutos < 0 ? '-' : '+';
  const abs = Math.abs(minutos);
  return `${signo}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

// Fecha y hora de Chile en formato MySQL: "2026-12-10 15:30:00"
function ahoraChile() {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).formatToParts(new Date()).reduce((obj, x) => ({ ...obj, [x.type]: x.value }), {});
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:00`;
}

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PUERTO || 3306),
  user: process.env.MYSQL_USUARIO,
  password: process.env.MYSQL_CONTRASENA,
  database: process.env.MYSQL_BASE,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  enableKeepAlive: true,
  // conexión segura para MySQL en la nube
  ssl: process.env.MYSQL_SSL === 'si' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined
});

// Cada conexión nueva usa la hora de Chile (la base en la nube viene en hora UTC)
pool.on('connection', (conexion) => {
  conexion.query(`SET time_zone = '${desfaseChile()}'`, (error) => {
    if (error) console.error('No se pudo poner la hora de Chile en MySQL:', error.message);
  });
});

// Se llama al iniciar el servidor para confirmar que MySQL responde.
async function probarMySQL() {
  const [filas] = await pool.query('SELECT 1 AS ok');
  return filas[0].ok === 1;
}

module.exports = { pool, probarMySQL, desfaseChile, ahoraChile };
