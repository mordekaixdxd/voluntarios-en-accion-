// Punto de entrada del servidor: node src/app.js
const { usaEnvPropio } = require('./utils/cargarConfig');
console.log('Configuración: ' + (usaEnvPropio ? '.env (bases locales)' : 'configuracion.env (bases en la nube)'));

const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');

const { probarMySQL } = require('./db/mysql');
const { probarMongo } = require('./db/mongo');
const { AlmacenSesiones, crearTablaSesiones } = require('./db/sesiones');
const rutasEstado = require('./routes/estado');
const rutasAuth = require('./routes/auth');
const rutasCatalogos = require('./routes/catalogos');
const rutasEmergencias = require('./routes/emergencias');
const rutasVoluntario = require('./routes/voluntario');
const rutasOrganizacion = require('./routes/organizacion');
const rutasRegistro = require('./routes/registro');
const rutasAdmin = require('./routes/admin');
const rutasAsistencia = require('./routes/asistencia');
const rutasRevision = require('./routes/revision');
const rutasEquipo = require('./routes/equipo');
const rutasNotificaciones = require('./routes/notificaciones');
const { programarRecordatorios } = require('./utils/avisos');
const { revisarCorreo } = require('./utils/correo');
const { limitarPeticiones, revisarOrigen, limpiarEntrada, manejarErrores } = require('./middlewares/seguridad');

if (!process.env.SESION_SECRETO) {
  console.error('Falta SESION_SECRETO en .env o en configuracion.env (revisa el README).');
  process.exit(1);
}

const EN_PRODUCCION = process.env.NODE_ENV === 'production';
const app = express();
app.set('query parser', 'simple');
if (EN_PRODUCCION) app.set('trust proxy', 1);

// Cabeceras seguras. La CSP solo deja cargar archivos de nuestro servidor
// y de los sitios que usan las páginas (Tailwind y Google Fonts).
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://lh3.googleusercontent.com'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"]
    }
  }
}));

app.use(express.json({ limit: '100kb' }));
app.use('/api', revisarOrigen, limpiarEntrada);
app.use('/api/login', limitarPeticiones({ maximo: 20, minutos: 5, mensaje: 'Demasiados intentos de inicio de sesión. Espera 5 minutos.' }));
app.use('/api/cuenta', limitarPeticiones({ maximo: 10, minutos: 15, mensaje: 'Demasiados intentos de cambio de contraseña. Espera unos minutos.' }));
app.use('/api/registro', limitarPeticiones({ maximo: 10, minutos: 15, mensaje: 'Demasiados registros desde este equipo. Espera unos minutos.' }));

app.use(session({
  name: 'va.sid',
  store: new AlmacenSesiones(),
  secret: process.env.SESION_SECRETO,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,       // el JavaScript de la página no puede leer la cookie
    sameSite: 'lax',
    secure: EN_PRODUCCION, // en la nube (HTTPS) la cookie solo viaja cifrada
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
app.use('/api', rutasRegistro);
app.use('/api', rutasAdmin);
app.use('/api', rutasAsistencia);
app.use('/api', rutasRevision);
app.use('/api', rutasEquipo);
app.use('/api', rutasNotificaciones);

// Cualquier otra ruta /api que no exista
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Páginas privadas: el servidor revisa la sesión ANTES de entregar el HTML.
// Así, si alguien copia el enlace sin haber iniciado sesión, no ve la página.
const PAGINAS_PRIVADAS = {
  'emergenciasvoluntariado.html': ['voluntario'],
  'perfilvoluntariado.html': ['voluntario'],
  'panelorganizacion.html': ['organizacion'],
  'gestionemergencia.html': ['organizacion'],
  'publicaremergencia.html': ['organizacion'],
  'equipoorganizacion.html': ['organizacion'],
  'perfilorganizacionl.html': ['organizacion'],
  'adminorganizaciones.html': ['admin']
};
const INICIO_POR_ROL = {
  voluntario: '/ExplorarEmergencia.html',
  organizacion: '/PanelOrganizacion.html',
  admin: '/AdminOrganizaciones.html'
};

// Revisa la sesión antes de mostrar una página privada
function protegerPaginas(req, res, next) {
  let pagina;
  try {
    pagina = path.basename(decodeURIComponent(req.path)).toLowerCase();
  } catch (error) {
    return res.status(400).end();
  }
  // Windows abre el mismo archivo con "Pagina.html." , "Pagina.html::$DATA" o nombres cortos "PAGINA~1.HTM"
  if (/[:~]/.test(pagina)) return res.status(404).end();
  pagina = pagina.replace(/[.\s]+$/, '');
  const rolesPermitidos = PAGINAS_PRIVADAS[pagina];
  if (!rolesPermitidos) return next();

  const usuario = req.session.usuario;
  if (!usuario) return res.redirect('/InicioSesion.html');
  if (!rolesPermitidos.includes(usuario.rol)) return res.redirect(INICIO_POR_ROL[usuario.rol] || '/InicioSesion.html');
  res.set('Cache-Control', 'no-store'); // que el navegador no guarde la página privada
  next();
}

app.get('/', (req, res) => res.redirect('/InicioSesion.html'));
app.use(protegerPaginas);
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(manejarErrores);

const PUERTO = Number(process.env.PUERTO || 3000);

app.listen(PUERTO, async () => {
  console.log(`Servidor listo en http://localhost:${PUERTO}`);
  revisarCorreo().then((estado) => {
    if (!estado.configurado) console.log('Correo: sin configurar (los correos se mostrarán aquí en la terminal)');
    else if (estado.ok) console.log(`Correo: listo, se envía desde ${process.env.CORREO_USUARIO}`);
    else console.log('Correo: NO funciona. Revisa CORREO_USUARIO y la contraseña de aplicación →', estado.error);
  });
  programarRecordatorios();
  try {
    await probarMySQL();
    console.log('MySQL: conectado');
    await crearTablaSesiones().catch((error) => console.log('Sesiones: falta la tabla "sesion" (créala en Workbench).', error.message));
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
