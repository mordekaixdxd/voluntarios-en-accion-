// Notificaciones dentro de la página (la campana de arriba).
const { pool } = require('../db/mysql');

// Crea una notificación para un usuario (si falla, solo se anota en la terminal)
async function notificar(idUsuario, titulo, mensaje, enlace = null) {
  if (!idUsuario) return;
  try {
    await pool.query(
      'INSERT INTO notificacion(id_usuario, titulo, mensaje, enlace) VALUES (?, ?, ?, ?)',
      [idUsuario, titulo.slice(0, 120), mensaje.slice(0, 300), enlace]
    );
  } catch (error) {
    console.error('No se pudo crear la notificación:', error.message);
  }
}

// Notifica a un trabajador de la organización (se busca su usuario)
async function notificarTrabajador(idTrabajador, titulo, mensaje, enlace) {
  const [[fila]] = await pool.query(
    'SELECT id_usuario FROM trabajador_organizacion WHERE id_trabajador_organizacion = ?',
    [idTrabajador]
  );
  if (fila) await notificar(fila.id_usuario, titulo, mensaje, enlace);
}

// Notifica a un voluntario (se busca su usuario)
async function notificarVoluntario(idVoluntario, titulo, mensaje, enlace = 'EmergenciasVoluntariado.html') {
  const [[fila]] = await pool.query('SELECT id_usuario FROM voluntariado WHERE id_voluntario = ?', [idVoluntario]);
  if (fila) await notificar(fila.id_usuario, titulo, mensaje, enlace);
}

module.exports = { notificar, notificarTrabajador, notificarVoluntario };
