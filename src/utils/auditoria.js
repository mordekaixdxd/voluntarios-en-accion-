// Guarda eventos de seguridad en la colección "auditoria" de MongoDB.
// Se guarda "en segundo plano": si MongoDB tarda o falla, la acción principal no espera ni se cae.
const { auditoria } = require('../db/mongo');

// Guarda un evento (ej: inicio de sesión fallido)
function registrarEvento(evento, usuario, detalle = {}, ip = null) {
  auditoria()
    .then((coleccion) => coleccion.insertOne({
      fecha: new Date(),
      evento,
      id_usuario: usuario ? usuario.id : null,
      rol: usuario ? usuario.rol : null,
      detalle,
      ip
    }))
    .catch((error) => console.error('No se pudo registrar el evento de auditoría:', error.message));
  return Promise.resolve();
}

module.exports = { registrarEvento };
