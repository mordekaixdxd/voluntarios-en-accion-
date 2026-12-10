// Controles que se ponen antes de una ruta (sección 10 del informe).
const { pool } = require('../db/mysql');
const { registrarEvento } = require('../utils/auditoria');

// Revisa en la base que la cuenta siga activa y actualiza el cargo y los permisos de la sesión.
// Así, si el administrador rechaza una organización o se desactiva una cuenta, deja de entrar al tiro.
async function cuentaVigente(usuario) {
  const [[fila]] = await pool.query(
    `SELECT u.activo, t.activo AS trabajador_activo, o.estado_verificado,
            c.nombre AS cargo, c.puede_publicar, c.puede_gestionar, c.puede_administrar_equipo
       FROM usuario u
       LEFT JOIN trabajador_organizacion t ON t.id_usuario = u.id_usuario
       LEFT JOIN tipo_cargo c   ON c.id_tipo_cargo = t.id_tipo_cargo
       LEFT JOIN organizacion o ON o.id_organizacion = t.id_organizacion
      WHERE u.id_usuario = ? AND u.rol = ?`,
    [usuario.id, usuario.rol]
  );
  if (!fila || !fila.activo) return false;
  if (usuario.rol === 'organizacion') {
    if (!fila.trabajador_activo || fila.estado_verificado !== 'verificado') return false;
    usuario.cargo = fila.cargo;
    usuario.permisos = {
      publicar: !!fila.puede_publicar,
      gestionar: !!fila.puede_gestionar,
      equipo: !!fila.puede_administrar_equipo
    };
  }
  return true;
}

// 1. Autenticación: ¿inició sesión y su cuenta sigue activa?
async function requiereSesion(req, res, next) {
  if (!req.session.usuario) {
    return res.status(401).json({ error: 'Debes iniciar sesión' });
  }
  try {
    if (!(await cuentaVigente(req.session.usuario))) {
      return req.session.destroy(() => {
        res.clearCookie('va.sid');
        res.status(401).json({ error: 'Tu cuenta ya no tiene acceso. Inicia sesión nuevamente.' });
      });
    }
    next();
  } catch (error) {
    next(error);
  }
}

// 2. Autorización: ¿su rol puede hacer esto?
function requiereRol(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.session.usuario.rol)) {
      registrarEvento('acceso_denegado', req.session.usuario, { ruta: req.originalUrl }, req.ip);
      return res.status(403).json({ error: 'No tienes permiso' });
    }
    next();
  };
}

module.exports = { requiereSesion, requiereRol };
