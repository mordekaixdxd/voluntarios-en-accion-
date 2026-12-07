// Guarda eventos de seguridad en la colección "auditoria" de MongoDB.
// Si MongoDB falla, la acción principal NO se cae: solo se avisa en la consola.
const { auditoria } = require('../db/mongo');

// Guarda un evento (ej: inicio de sesión fallido)
async function registrarEvento(evento, usuario, detalle = {}, ip = null) {
  try {
    const coleccion = await auditoria();
    await coleccion.insertOne({
      fecha: new Date(),
      evento,
      id_usuario: usuario ? usuario.id : null,
      rol: usuario ? usuario.rol : null,
      detalle,
      ip
    });
  } catch (error) {
    console.error('No se pudo registrar el evento de auditoría:', error.message);
  }
}

module.exports = { registrarEvento };
