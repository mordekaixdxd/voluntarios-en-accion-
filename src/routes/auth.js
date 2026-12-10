// Rutas de autenticación: inicio de sesión, cierre y sesión actual.
// Pueden entrar: voluntarios, cada persona del equipo de una organización
// (jefe, administradores y trabajadores, cada uno con su cuenta) y el administrador.
const express = require('express');
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { registrarEvento } = require('../utils/auditoria');
const { requiereSesion } = require('../middlewares/auth');
const { contrasena: reglaContrasena } = require('../utils/validaciones');

const router = express.Router();

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 15;
// Se compara contra este hash cuando el correo no existe, así la respuesta tarda lo mismo
const HASH_FALSO = bcrypt.hashSync('contrasena-que-no-existe', 10);

// Intentos fallidos por correo + equipo (IP). Se bloquea solo a quien se equivoca,
// así nadie puede dejar sin acceso al dueño de la cuenta desde otro computador.
const intentosFallidos = new Map();
setInterval(() => {
  const ahora = Date.now();
  for (const [clave, datos] of intentosFallidos) if (datos.vence < ahora) intentosFallidos.delete(clave);
}, 60 * 1000).unref();

// Revisa si el correo está bloqueado en este equipo
function estaBloqueado(clave) {
  const datos = intentosFallidos.get(clave);
  return !!(datos && datos.bloqueadoHasta > Date.now());
}

// Suma un intento malo y bloquea al llegar a 5
function sumarIntentoFallido(clave) {
  const ahora = Date.now();
  let datos = intentosFallidos.get(clave);
  if (!datos || datos.vence < ahora) datos = { cantidad: 0, bloqueadoHasta: 0 };
  datos.cantidad++;
  datos.vence = ahora + MINUTOS_BLOQUEO * 60 * 1000;
  if (datos.cantidad >= MAX_INTENTOS) {
    datos.bloqueadoHasta = datos.vence;
    datos.cantidad = 0;
  }
  intentosFallidos.set(clave, datos);
  return datos;
}

// A qué página va cada rol después de entrar
const PAGINA_INICIO = {
  voluntario: 'ExplorarEmergencia.html',
  organizacion: 'PanelOrganizacion.html',
  admin: 'AdminOrganizaciones.html'
};

// POST /api/login  { correo, contrasena }
router.post(
  '/login',
  // Validación de datos
  body('correo').trim().toLowerCase().isEmail(),
  body('contrasena').isString().isLength({ min: 1, max: 100 }),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ error: 'Correo o contraseña con formato inválido' });
    }
    const { correo, contrasena } = req.body;
    const claveIntentos = `${correo}|${req.ip}`;

    if (estaBloqueado(claveIntentos)) {
      return res.status(423).json({ error: `Demasiados intentos fallidos. Intenta en ${MINUTOS_BLOQUEO} minutos.` });
    }

    try {
      // Consulta parametrizada: el "?" evita la inyección SQL.
      // Se une con voluntariado y con trabajador_organizacion para saber quién es la persona.
      const [filas] = await pool.query(
        `SELECT u.id_usuario, u.hash_contra, u.rol, u.activo,
                v.id_voluntario,
                CONCAT(v.nombres, ' ', v.apellido_paterno) AS nombre_voluntario,
                t.id_trabajador_organizacion, t.id_organizacion, t.activo AS trabajador_activo,
                CONCAT(t.nombres, ' ', t.apellido_paterno) AS nombre_trabajador,
                c.nombre AS cargo, c.puede_publicar, c.puede_gestionar, c.puede_administrar_equipo,
                o.nombre AS organizacion, o.estado_verificado
           FROM usuario u
           LEFT JOIN voluntariado v            ON v.id_usuario = u.id_usuario
           LEFT JOIN trabajador_organizacion t ON t.id_usuario = u.id_usuario
           LEFT JOIN tipo_cargo c              ON c.id_tipo_cargo = t.id_tipo_cargo
           LEFT JOIN organizacion o            ON o.id_organizacion = t.id_organizacion
          WHERE u.correo = ?`,
        [correo]
      );
      const usuario = filas[0];

      // Mensaje genérico: no revela si el correo existe (caso de prueba CP-11)
      const errorGenerico = () => res.status(401).json({ error: 'Correo o contraseña incorrectos' });

      if (!usuario || !usuario.activo) {
        await bcrypt.compare(contrasena, HASH_FALSO);
        if (sumarIntentoFallido(claveIntentos).bloqueadoHasta) {
          return res.status(423).json({ error: `Demasiados intentos fallidos. Intenta en ${MINUTOS_BLOQUEO} minutos.` });
        }
        return errorGenerico();
      }
      if (usuario.rol === 'organizacion' && (!usuario.id_trabajador_organizacion || !usuario.trabajador_activo)) {
        return errorGenerico(); // persona dada de baja del equipo
      }

      const correcta = await bcrypt.compare(contrasena, usuario.hash_contra);

      if (!correcta) {
        const datos = sumarIntentoFallido(claveIntentos);
        if (datos.bloqueadoHasta) {
          await registrarEvento('login_bloqueado', { id: usuario.id_usuario, rol: usuario.rol }, {}, req.ip);
          return res.status(423).json({ error: `Demasiados intentos fallidos. Intenta en ${MINUTOS_BLOQUEO} minutos.` });
        }
        await registrarEvento('login_fallido', { id: usuario.id_usuario, rol: usuario.rol }, { intentos: datos.cantidad }, req.ip);
        return errorGenerico();
      }

      intentosFallidos.delete(claveIntentos);

      // La organización solo puede entrar cuando el administrador de la página la verificó
      if (usuario.rol === 'organizacion' && usuario.estado_verificado !== 'verificado') {
        await registrarEvento('login_organizacion_no_verificada', { id: usuario.id_usuario, rol: usuario.rol }, { estado: usuario.estado_verificado }, req.ip);
        return res.status(403).json({
          error: usuario.estado_verificado === 'rechazado'
            ? 'Tu organización fue rechazada por el administrador. Comunícate con Voluntarios en Acción para revisar tus datos.'
            : 'Tu organización está esperando la aprobación del administrador. Podrás ingresar cuando sea verificada.'
        });
      }

      const datosSesion = { id: usuario.id_usuario, rol: usuario.rol, nombre: 'Administrador' };
      if (usuario.rol === 'voluntario') {
        datosSesion.nombre = usuario.nombre_voluntario;
        datosSesion.id_voluntario = usuario.id_voluntario;
      }
      if (usuario.rol === 'organizacion') {
        datosSesion.nombre = usuario.nombre_trabajador;
        datosSesion.id_trabajador_organizacion = usuario.id_trabajador_organizacion;
        datosSesion.id_organizacion = usuario.id_organizacion;
        datosSesion.organizacion = usuario.organizacion;
        datosSesion.cargo = usuario.cargo;
        datosSesion.permisos = {
          publicar: !!usuario.puede_publicar,
          gestionar: !!usuario.puede_gestionar,
          equipo: !!usuario.puede_administrar_equipo
        };
      }

      // regenerate: nueva sesión con id nuevo (evita la fijación de sesión)
      req.session.regenerate(async (error) => {
        if (error) return res.status(500).json({ error: 'No se pudo iniciar sesión' });
        req.session.usuario = datosSesion;
        await registrarEvento('login_exitoso', datosSesion, {}, req.ip);
        res.json({
          rol: datosSesion.rol,
          nombre: datosSesion.nombre,
          cargo: datosSesion.cargo || null,
          redireccion: PAGINA_INICIO[datosSesion.rol]
        });
      });
    } catch (error) {
      // Error sin detalles internos para el usuario; el detalle queda en la consola del servidor
      console.error('Error en /api/login:', error);
      res.status(500).json({ error: 'Ocurrió un problema. Intenta nuevamente.' });
    }
  }
);

// POST /api/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('va.sid');
    res.json({ ok: true });
  });
});

// Función para que cualquier usuario cambie su contraseña  { actual, nueva }
router.post(
  '/cuenta/contrasena',
  requiereSesion,
  body('actual').isString().isLength({ min: 1, max: 100 }),
  reglaContrasena('nueva'),
  async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
      return res.status(400).json({
        error: errores.array()[0].path === 'nueva'
          ? 'La nueva contraseña debe tener entre 8 y 72 caracteres, con letras y números'
          : 'Escribe tu contraseña actual'
      });
    }
    const usuario = req.session.usuario;
    const claveIntentos = `cambio|${usuario.id}`;
    if (estaBloqueado(claveIntentos)) {
      return res.status(423).json({ error: `Demasiados intentos. Intenta en ${MINUTOS_BLOQUEO} minutos.` });
    }
    try {
      const [[fila]] = await pool.query('SELECT hash_contra FROM usuario WHERE id_usuario = ?', [usuario.id]);
      if (!fila || !(await bcrypt.compare(req.body.actual, fila.hash_contra))) {
        sumarIntentoFallido(claveIntentos);
        return res.status(401).json({ error: 'La contraseña actual no es correcta' });
      }
      if (req.body.actual === req.body.nueva) {
        return res.status(400).json({ error: 'La nueva contraseña debe ser distinta a la actual' });
      }
      intentosFallidos.delete(claveIntentos);
      const nuevoHash = await bcrypt.hash(req.body.nueva, 10);
      await pool.query('UPDATE usuario SET hash_contra = ? WHERE id_usuario = ?', [nuevoHash, usuario.id]);
      // Se cierran las otras sesiones abiertas de esta cuenta y esta queda con un id nuevo
      await pool.query('DELETE FROM sesion WHERE id_sesion <> ? AND datos LIKE ?', [req.sessionID, `%"usuario":{"id":${Number(usuario.id)},%`]);
      registrarEvento('cambio_contrasena', usuario, {}, req.ip);
      req.session.regenerate((error) => {
        if (error) return res.status(500).json({ error: 'Contraseña cambiada. Vuelve a iniciar sesión.' });
        req.session.usuario = usuario;
        res.json({ ok: true, mensaje: 'Contraseña cambiada correctamente.' });
      });
    } catch (error) {
      console.error('Error en POST /api/cuenta/contrasena:', error);
      res.status(500).json({ error: 'No se pudo cambiar la contraseña' });
    }
  }
);

// GET /api/sesion → quién está conectado (las páginas lo usan para el menú y el nombre)
router.get('/sesion', (req, res) => {
  res.json({ usuario: req.session.usuario || null });
});

module.exports = router;
