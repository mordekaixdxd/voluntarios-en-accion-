// carga la configuración: si hay .env se usa ese; si no, configuracion.env (bases en la nube)
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const raiz = path.join(__dirname, '..', '..');
const archivoEnv = path.join(raiz, '.env');
const usaEnvPropio = fs.existsSync(archivoEnv);

dotenv.config({ path: usaEnvPropio ? archivoEnv : path.join(raiz, 'configuracion.env') });

module.exports = { usaEnvPropio };
