// Revisión de postulaciones (T08): la organización acepta o rechaza a los voluntarios.
//   POST /api/organizacion/postulaciones/:id/aceptar
//   POST /api/organizacion/postulaciones/:id/rechazar   { motivo }
const express = require('express');
const { param, body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');
const { notificarVoluntario } = require('../utils/notificaciones');
const { enviarCorreo, escapar } = require('../utils/correo');

// Fecha y hora legibles para el correo: "sáb 12 dic, 09:00"
function fechaLegible(valor) {
  const fecha = new Date(String(valor).replace(' ', 'T'));
  return fecha.toLocaleString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
}

// Envía al voluntario el correo con la respuesta de la organización (aceptado o rechazado)
async function enviarCorreoRespuesta(idPostulacion, aceptada, motivo, revisor) {
  const [[d]] = await pool.query(
    `SELECT CONCAT(v.nombres, ' ', v.apellido_paterno) AS voluntario, u.correo,
            t.titulo AS tarea, t.horario_inicio, t.horario_termino, t.instrucciones,
            e.titulo AS emergencia, e.punto_encuentro, co.nombre AS comuna,
            o.nombre AS organizacion, o.nombre_fantasia, o.telefono AS telefono_organizacion, o.direccion,
            CONCAT(en.nombres, ' ', en.apellido_paterno) AS encargado, en.telefono AS telefono_encargado, ue.correo AS correo_encargado
       FROM postulacion p
       JOIN voluntariado v ON v.id_voluntario = p.id_voluntario
       JOIN usuario u      ON u.id_usuario = v.id_usuario
       JOIN tarea t        ON t.id_tarea = p.id_tarea
       JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
       JOIN comuna co      ON co.id_comuna = e.id_comuna
       JOIN organizacion o ON o.id_organizacion = e.id_organizacion
       JOIN trabajador_organizacion en ON en.id_trabajador_organizacion = e.id_encargado
       JOIN usuario ue     ON ue.id_usuario = en.id_usuario
      WHERE p.id_postulacion = ?`,
    [idPostulacion]
  );
  if (!d) return;

  const nombreOrganizacion = d.nombre_fantasia ? `${d.organizacion} (${d.nombre_fantasia})` : d.organizacion;
  const datosOrganizacion = `<strong>Organización:</strong> ${escapar(nombreOrganizacion)}<br>
    <strong>Teléfono:</strong> ${escapar(d.telefono_organizacion)}${d.direccion ? `<br><strong>Dirección:</strong> ${escapar(d.direccion)}` : ''}<br>
    <strong>Revisado por:</strong> ${escapar(revisor)}`;
  const datosTarea = `<strong>Emergencia:</strong> ${escapar(d.emergencia)} (${escapar(d.comuna)})<br>
    <strong>Tarea:</strong> ${escapar(d.tarea)}<br>
    <strong>Horario:</strong> ${escapar(fechaLegible(d.horario_inicio))} a ${escapar(fechaLegible(d.horario_termino))}`;

  const parrafos = aceptada
    ? [
        `Hola ${escapar(d.voluntario)},`,
        `<strong>¡Fuiste aceptado!</strong> ${escapar(d.organizacion)} te espera en la tarea "${escapar(d.tarea)}".`,
        datosTarea + `<br><strong>Punto de encuentro:</strong> ${escapar(d.punto_encuentro)}`,
        `<strong>Encargado:</strong> ${escapar(d.encargado)} · ${escapar(d.telefono_encargado)} · ${escapar(d.correo_encargado)}`,
        datosOrganizacion,
        d.instrucciones ? `<strong>Instrucciones:</strong><br>${escapar(d.instrucciones).replace(/\n/g, '<br>')}` : '',
        'Recuerda marcar tu llegada en "Mis emergencias". Si llegas más de 15 minutos tarde recibirás una advertencia.'
      ].filter(Boolean)
    : [
        `Hola ${escapar(d.voluntario)},`,
        `${escapar(d.organizacion)} <strong>no pudo aceptar</strong> tu postulación a "${escapar(d.tarea)}".`,
        `<strong>Motivo:</strong> ${escapar(motivo)}`,
        datosTarea,
        datosOrganizacion,
        'Gracias por tu disposición. Puedes postular a otras tareas en "Explorar emergencias".'
      ];

  await enviarCorreo({
    para: d.correo,
    asunto: aceptada ? `Fuiste aceptado en "${d.tarea}"` : `Respuesta a tu postulación en "${d.tarea}"`,
    titulo: aceptada ? 'Postulación aceptada' : 'Postulación no aceptada',
    parrafos,
    boton: { texto: 'Ver mis emergencias', url: (process.env.URL_PAGINA || 'http://localhost:3000') + '/EmergenciasVoluntariado.html' }
  });
}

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
      enviarCorreoRespuesta(req.params.id, true, null, usuario.nombre).catch((error) => console.error('Correo de aceptación:', error.message));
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
      enviarCorreoRespuesta(req.params.id, false, req.body.motivo, usuario.nombre).catch((error) => console.error('Correo de rechazo:', error.message));
      res.json({ ok: true, mensaje: 'Postulación rechazada' });
    } catch (error) {
      console.error('Error en POST /api/organizacion/postulaciones/:id/rechazar:', error);
      res.status(500).json({ error: 'No se pudo rechazar la postulación' });
    }
  }
);

module.exports = router;
