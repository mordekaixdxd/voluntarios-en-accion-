// Punto de entrada del servidor: node src/app.js
require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');

const { probarMySQL } = require('./db/mysql');
const { probarMongo } = require('./db/mongo');
const rutasEstado = require('./routes/estado');
const rutasAuth = require('./routes/auth');
const rutasCatalogos = require('./routes/catalogos');
const rutasEmergencias = require('./routes/emergencias');
const rutasVoluntario = require('./routes/voluntario');
const rutasOrganizacion = require('./routes/organizacion');

if (!process.env.SESION_SECRETO) {
  console.error('Falta SESION_SECRETO en el archivo .env (revisa el paso 4 del README).');
  process.exit(1);
}

const app = express();

// Cabeceras seguras. La política de contenido (CSP) se desactiva por ahora
// porque las páginas de Stitch cargan Tailwind y Google Fonts desde internet.
app.use(helmet({ contentSecurityPolicy: false }));

app.use(express.json({ limit: '100kb' }));

app.use(session({
  name: 'va.sid',
  secret: process.env.SESION_SECRETO,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,       // el JavaScript de la página no puede leer la cookie
    sameSite: 'lax',
    secure: false,        // pasar a true cuando la página use HTTPS en la nube
    maxAge: 1000 * 60 * 60 * 2 // 2 horas
  }
}));

// Rutas de la API
app.use('/api', rutasEstado);
app.use('/api', rutasAuth);
app.use('/api', rutasCatalogos);
app.use('/api', rutasEmergencias);
app.use('/api', rutasVoluntario);
app.use('/api', rutasOrganizacion);

// Cualquier otra ruta /api que no exista
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Páginas HTML (copiadas desde template/). La raíz abre el inicio de sesión.
app.get('/', (req, res) => res.redirect('/InicioSesion.html'));
app.use(express.static(path.join(__dirname, '..', 'public')));

const PUERTO = Number(process.env.PUERTO || 3000);

app.listen(PUERTO, async () => {
  console.log(`Servidor listo en http://localhost:${PUERTO}`);
  try {
    await probarMySQL();
    console.log('MySQL: conectado');
  } catch (error) {
    console.error('MySQL: NO conectado →', error.message);
  }
  try {
    await probarMongo();
    console.log('MongoDB: conectado');
  } catch (error) {
    console.error('MongoDB: NO conectado →', error.message);
  }
});
