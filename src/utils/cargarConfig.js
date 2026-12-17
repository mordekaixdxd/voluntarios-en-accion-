// carga la configuración: si hay .env se usa ese; si no, configuracion.env (bases en la nube)
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const raiz = path.join(__dirname, '..', '..');
const archivoEnv = path.join(raiz, '.env');
const archivoNube = path.join(raiz, 'configuracion.env');
const usaEnvPropio = fs.existsSync(archivoEnv);

// Ninguno de los dos: avisa qué hacer (las contraseñas no están en GitHub por seguridad)
if (!usaEnvPropio && !fs.existsSync(archivoNube)) {
  console.error('Falta el archivo configuracion.env.');
  console.error('Por seguridad no está en GitHub: pídeselo al equipo y déjalo en la carpeta del proyecto,');
  console.error('o copia configuracion.env.example como configuracion.env y complétalo.');
  process.exit(1);
}

dotenv.config({ path: usaEnvPropio ? archivoEnv : archivoNube });

module.exports = { usaEnvPropio };
