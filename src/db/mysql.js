// Conexión a MySQL con un "pool": un grupo de conexiones que se reutilizan.
// Así no se abre una conexión nueva en cada consulta.
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PUERTO || 3306),
  user: process.env.MYSQL_USUARIO,
  password: process.env.MYSQL_CONTRASENA,
  database: process.env.MYSQL_BASE,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true
});

// Se llama al iniciar el servidor para confirmar que MySQL responde.
async function probarMySQL() {
  const [filas] = await pool.query('SELECT 1 AS ok');
  return filas[0].ok === 1;
}

module.exports = { pool, probarMySQL };
