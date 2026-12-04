// Controles que se ponen antes de una ruta (sección 10 del informe).
const { registrarEvento } = require('../utils/auditoria');

// 1. Autenticación: ¿inició sesión?
function requiereSesion(req, res, next) {
  if (!req.session.usuario) {
    return res.status(401).json({ error: 'Debes iniciar sesión' });
  }
  next();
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
