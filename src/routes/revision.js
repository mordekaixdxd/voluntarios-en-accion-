// Revisión de postulaciones (T08): la organización acepta o rechaza a los voluntarios.
//   POST /api/organizacion/postulaciones/:id/aceptar
//   POST /api/organizacion/postulaciones/:id/rechazar   { motivo }
const express = require('express');
const { param, body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');
const { notificarVoluntario } = require('../utils/notificaciones');

const router = express.Router();

// Solo deja pasar a quien puede aceptar o rechazar postulaciones
function puedeGestionar(req, res, next) {
  const permisos = req.session.usuario.permisos;
  if (permisos && permisos.gestionar) return next();
  return res.status(403).json({ error: 'Tu cargo no permite aceptar o rechazar postulaciones' });
}

// Busca la postulación solo si es de una emergencia de esta organización
async function buscarPostulacion(conexion, idPostulacion, idOrganizacion) {
  const [[postulacion]] = await conexion.query(
    `SELECT p.id_postulacion, p.id_voluntario, p.estado, p.id_tarea, t.titulo AS tarea, e.estado AS estado_emergencia,
            o.nombre AS organizacion
       FROM postulacion p
       JOIN tarea t        ON t.id_tarea = p.id_tarea
       JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
       JOIN organizacion o ON o.id_organizacion = e.id_organizacion
      WHERE p.id_postulacion = ? AND e.id_organizacion = ?`,
    [idPostulacion, idOrganizacion]
  );
  return postulacion;
}

// Función para que la organización ACEPTE una postulación (usa un cupo)
router.post(
  '/organizacion/postulaciones/:id/aceptar',
  requiereSesion, requiereRol('organizacion'), puedeGestionar,
  param('id').isInt({ min: 1 }).toInt(),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Postulación inválida' });
    const usuario = req.session.usuario;
    let conexion;
    try {
      conexion = await pool.getConnection();
      await conexion.beginTransaction();

      const postulacion = await buscarPostulacion(conexion, req.params.id, usuario.id_organizacion);
      if (!postulacion) {
        await conexion.rollback();
        return res.status(404).json({ error: 'Postulación no encontrada' });
      }
      if (postulacion.estado !== 'pendiente') {
        await conexion.rollback();
        return res.status(409).json({ error: 'Esta postulación ya fue revisada' });
      }
      if (postulacion.estado_emergencia !== 'activa') {
        await conexion.rollback();
        return res.status(409).json({ error: 'La emergencia no está activa' });
      }

      // FOR UPDATE: bloquea la tarea para que dos personas no tomen el último cupo al mismo tiempo
      const [[tarea]] = await conexion.query(
        'SELECT cupos_requeridos FROM tarea WHERE id_tarea = ? FOR UPDATE',
        [postulacion.id_tarea]
      );
      const [[{ aceptados }]] = await conexion.query(
        "SELECT COUNT(*) AS aceptados FROM postulacion WHERE id_tarea = ? AND estado = 'aceptada'",
        [postulacion.id_tarea]
      );
      if (aceptados >= tarea.cupos_requeridos) {
        await conexion.rollback();
        return res.status(409).json({ error: 'Los cupos de esta tarea ya están completos' });
      }

      await conexion.query(
        "UPDATE postulacion SET estado = 'aceptada', motivo_rechazo = NULL, revisada_por = ? WHERE id_postulacion = ?",
        [usuario.id_trabajador_organizacion, req.params.id]
      );
      await conexion.commit();

      await registrarEvento('postulacion_aceptada', usuario, { id_postulacion: req.params.id }, req.ip);
      await notificarVoluntario(postulacion.id_voluntario, 'Postulación aceptada',
        `${postulacion.organizacion} te aceptó en "${postulacion.tarea}". Recuerda marcar tu llegada a la hora.`);
      res.json({ ok: true, mensaje: 'Postulación aceptada' });
    } catch (error) {
      if (conexion) await conexion.rollback().catch(() => {});
      console.error('Error en POST /api/organizacion/postulaciones/:id/aceptar:', error);
      res.status(500).json({ error: 'No se pudo aceptar la postulación' });
    } finally {
      if (conexion) conexion.release();
    }
  }
);

// Función para que la organización RECHACE una postulación (con motivo)
router.post(
  '/organizacion/postulaciones/:id/rechazar',
  requiereSesion, requiereRol('organizacion'), puedeGestionar,
  param('id').isInt({ min: 1 }).toInt(),
  body('motivo').isString().trim().isLength({ min: 5, max: 200 }),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ error: 'El motivo debe tener entre 5 y 200 caracteres' });
    }
    const usuario = req.session.usuario;
    try {
      const postulacion = await buscarPostulacion(pool, req.params.id, usuario.id_organizacion);
      if (!postulacion) return res.status(404).json({ error: 'Postulación no encontrada' });
      if (postulacion.estado !== 'pendiente') return res.status(409).json({ error: 'Esta postulación ya fue revisada' });

      await pool.query(
        "UPDATE postulacion SET estado = 'rechazada', motivo_rechazo = ?, revisada_por = ? WHERE id_postulacion = ? AND estado = 'pendiente'",
        [req.body.motivo, usuario.id_trabajador_organizacion, req.params.id]
      );
      await registrarEvento('postulacion_rechazada', usuario, { id_postulacion: req.params.id }, req.ip);
      await notificarVoluntario(postulacion.id_voluntario, 'Postulación rechazada',
        `${postulacion.organizacion} no pudo aceptarte en "${postulacion.tarea}". Motivo: ${req.body.motivo}`);
      res.json({ ok: true, mensaje: 'Postulación rechazada' });
    } catch (error) {
      console.error('Error en POST /api/organizacion/postulaciones/:id/rechazar:', error);
      res.status(500).json({ error: 'No se pudo rechazar la postulación' });
    }
  }
);

module.exports = router;
