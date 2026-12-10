// Registro de horas: el voluntario aceptado marca su llegada y su salida.
//   POST /api/voluntario/postulaciones/:id/llegada   → marca la llegada (revisa si llegó tarde)
//   POST /api/voluntario/postulaciones/:id/salida    → marca la salida y calcula las horas
//   POST /api/organizacion/postulaciones/:id/salida  → la organización cierra el turno si el voluntario lo olvidó
// Cada llegada y salida le llega como notificación al encargado de la emergencia.
// Si llega más de 15 minutos tarde recibe una advertencia por correo; a la tercera
// advertencia en la misma organización queda retirado y bloqueado en sus emergencias.
const express = require('express');
const { param, body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');
const { notificarTrabajador, notificarVoluntario } = require('../utils/notificaciones');
const { enviarCorreo, escapar } = require('../utils/correo');

const router = express.Router();

// Se puede marcar la llegada desde 2 horas antes del inicio de la tarea
const HORAS_ANTES_PERMITIDAS = 2;
// Minutos de atraso permitidos antes de una advertencia
const MINUTOS_TOLERANCIA = 15;
// Con esta cantidad de advertencias el voluntario queda fuera de la organización
const MAX_ADVERTENCIAS = 3;

// Marca la salida. Las horas solo cuentan dentro del horario de la tarea
// (llegar 2 horas antes o marcar la salida días después no suma horas de más).
// La salida nunca puede quedar igual a la entrada (la tabla lo exige), por eso mínimo 1 minuto.
const SQL_SALIDA = `UPDATE asistencia a
                      JOIN postulacion p ON p.id_postulacion = a.id_postulacion
                      JOIN tarea t       ON t.id_tarea = p.id_tarea
                       SET a.hora_salida = GREATEST(NOW(), DATE_ADD(a.hora_ingreso, INTERVAL 1 MINUTE)),
                           a.horas = ROUND(GREATEST(TIMESTAMPDIFF(MINUTE, GREATEST(a.hora_ingreso, t.horario_inicio),
                                                                  LEAST(NOW(), t.horario_termino)), 0) / 60, 2),
                           a.observaciones = COALESCE(?, a.observaciones)
                     WHERE a.id_asistencia = ? AND a.hora_salida IS NULL`;

// Postulaciones que se están procesando ahora (evita doble clic: dos llegadas o dos advertencias)
const enProceso = new Set();

// Busca la postulación con todo lo necesario para marcar llegada o salida
async function buscarPostulacion(condicion, valores) {
  const [[fila]] = await pool.query(
    `SELECT p.id_postulacion, p.id_voluntario, p.estado, t.titulo AS tarea, t.horario_inicio,
            e.id_emergencia, e.titulo AS emergencia, e.estado AS estado_emergencia, e.id_encargado,
            o.id_organizacion, o.nombre AS organizacion,
            CONCAT(v.nombres, ' ', v.apellido_paterno) AS voluntario, u.correo,
            (NOW() >= DATE_SUB(t.horario_inicio, INTERVAL ${HORAS_ANTES_PERMITIDAS} HOUR)) AS puede_llegar,
            (NOW() > t.horario_termino) AS terminada,
            GREATEST(TIMESTAMPDIFF(MINUTE, t.horario_inicio, NOW()), 0) AS minutos_atraso,
            a.id_asistencia, a.hora_ingreso, a.hora_salida
       FROM postulacion p
       JOIN tarea t        ON t.id_tarea = p.id_tarea
       JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
       JOIN organizacion o ON o.id_organizacion = e.id_organizacion
       JOIN voluntariado v ON v.id_voluntario = p.id_voluntario
       JOIN usuario u      ON u.id_usuario = v.id_usuario
       LEFT JOIN asistencia a ON a.id_postulacion = p.id_postulacion
      WHERE ${condicion}`,
    valores
  );
  return fila;
}

// Hora actual en formato 14:05 (para los mensajes)
function horaActual() {
  return new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Santiago' });
}

// Registra una advertencia por atraso; si es la tercera, retira y bloquea al voluntario
async function aplicarAdvertencia(p) {
  await pool.query(
    'INSERT INTO advertencia (id_voluntario, id_organizacion, id_postulacion, minutos_atraso) VALUES (?, ?, ?, ?)',
    [p.id_voluntario, p.id_organizacion, p.id_postulacion, p.minutos_atraso]
  );
  const [[{ total }]] = await pool.query(
    'SELECT COUNT(*) AS total FROM advertencia WHERE id_voluntario = ? AND id_organizacion = ?',
    [p.id_voluntario, p.id_organizacion]
  );
  const retirado = total >= MAX_ADVERTENCIAS;

  if (retirado) {
    const motivo = `Retirado por ${MAX_ADVERTENCIAS} advertencias de atraso`;
    await pool.query(
      `INSERT INTO voluntario_bloqueado (id_voluntario, id_organizacion, motivo) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE motivo = VALUES(motivo), fecha = NOW()`,
      [p.id_voluntario, p.id_organizacion, motivo]
    );
    // Se le quitan todas sus postulaciones vigentes en esta organización
    await pool.query(
      `UPDATE postulacion po
         JOIN tarea t      ON t.id_tarea = po.id_tarea
         JOIN emergencia e ON e.id_emergencia = t.id_emergencia
          SET po.estado = 'retirada', po.motivo_rechazo = ?
        WHERE po.id_voluntario = ? AND e.id_organizacion = ? AND po.estado IN ('pendiente', 'aceptada')`,
      [motivo, p.id_voluntario, p.id_organizacion]
    );
  }

  const titulo = retirado
    ? 'Fuiste retirado de las emergencias de ' + p.organizacion
    : `Advertencia por atraso (${total} de ${MAX_ADVERTENCIAS})`;
  const mensaje = retirado
    ? `Llegaste ${p.minutos_atraso} minutos tarde por ${MAX_ADVERTENCIAS}ª vez. Debes retirarte del lugar y ya no puedes postular a las emergencias de ${p.organizacion}.`
    : `Llegaste ${p.minutos_atraso} minutos tarde a "${p.tarea}". A la ${MAX_ADVERTENCIAS}ª advertencia serás retirado de las emergencias de ${p.organizacion}.`;

  await notificarVoluntario(p.id_voluntario, titulo, mensaje);
  enviarCorreo({
    para: p.correo,
    asunto: titulo,
    titulo,
    parrafos: [
      `Hola ${escapar(p.voluntario)},`,
      escapar(mensaje),
      retirado
        ? 'Si crees que es un error, comunícate con la organización.'
        : `Recuerda llegar a la hora: se permiten ${MINUTOS_TOLERANCIA} minutos de atraso.`
    ]
  }).catch((error) => console.error('Correo de advertencia:', error.message));

  return { total, retirado, mensaje };
}

// Función para que el voluntario marque su LLEGADA a la tarea
router.post(
  '/voluntario/postulaciones/:id/llegada',
  requiereSesion, requiereRol('voluntario'),
  param('id').isInt({ min: 1 }).toInt(),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Postulación inválida' });
    if (enProceso.has(req.params.id)) return res.status(409).json({ error: 'Ya estamos registrando tu llegada' });
    enProceso.add(req.params.id);
    try {
      const p = await buscarPostulacion('p.id_postulacion = ? AND p.id_voluntario = ?', [req.params.id, req.session.usuario.id_voluntario]);
      if (!p) return res.status(404).json({ error: 'Postulación no encontrada' });
      if (p.estado !== 'aceptada') return res.status(409).json({ error: 'Solo puedes marcar llegada en tareas donde fuiste aceptado' });
      if (p.estado_emergencia !== 'activa') return res.status(409).json({ error: 'La emergencia no está activa' });
      if (p.id_asistencia) return res.status(409).json({ error: 'Ya marcaste tu llegada a esta tarea' });
      if (p.terminada) return res.status(409).json({ error: 'Esta tarea ya terminó' });
      if (!p.puede_llegar) {
        return res.status(409).json({ error: `Puedes marcar tu llegada desde ${HORAS_ANTES_PERMITIDAS} horas antes del inicio de la tarea` });
      }

      // ¿Llegó tarde?
      let advertencia = null;
      if (p.minutos_atraso > MINUTOS_TOLERANCIA) {
        advertencia = await aplicarAdvertencia(p);
        if (advertencia.retirado) {
          await registrarEvento('voluntario_retirado', req.session.usuario, { id_postulacion: p.id_postulacion, id_organizacion: p.id_organizacion }, req.ip);
          await notificarTrabajador(p.id_encargado, 'Voluntario retirado',
            `${p.voluntario} llegó ${p.minutos_atraso} min tarde a "${p.tarea}" (3ª advertencia). Quedó retirado y bloqueado en la organización.`,
            `GestionEmergencia.html?id=${p.id_emergencia}`);
          return res.status(403).json({ error: advertencia.mensaje, retirado: true });
        }
      }

      await pool.query('INSERT INTO asistencia (id_postulacion, hora_ingreso) VALUES (?, NOW())', [p.id_postulacion]);
      await registrarEvento('asistencia_llegada', req.session.usuario, { id_postulacion: p.id_postulacion, atraso: p.minutos_atraso }, req.ip);

      const detalleAtraso = advertencia ? ` con ${p.minutos_atraso} min de atraso (advertencia ${advertencia.total} de ${MAX_ADVERTENCIAS})` : '';
      await notificarTrabajador(p.id_encargado, 'Llegada de voluntario',
        `${p.voluntario} marcó su llegada a "${p.tarea}" a las ${horaActual()}${detalleAtraso}.`,
        `GestionEmergencia.html?id=${p.id_emergencia}`);

      res.status(201).json({
        ok: true,
        advertencia: advertencia ? advertencia.mensaje : null,
        mensaje: advertencia ? 'Llegada registrada con advertencia por atraso.' : 'Llegada registrada. ¡Gracias por ayudar!'
      });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya marcaste tu llegada a esta tarea' });
      console.error('Error en POST /api/voluntario/postulaciones/:id/llegada:', error);
      res.status(500).json({ error: 'No se pudo registrar la llegada' });
    } finally {
      enProceso.delete(req.params.id);
    }
  }
);

// Función para que el voluntario marque su SALIDA (con lo que hizo en el turno)
router.post(
  '/voluntario/postulaciones/:id/salida',
  requiereSesion, requiereRol('voluntario'),
  param('id').isInt({ min: 1 }).toInt(),
  body('observaciones').isString().trim().isLength({ min: 5, max: 500 }),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ error: 'Escribe en la bitácora lo que hiciste en el turno (entre 5 y 500 caracteres)' });
    }
    try {
      const p = await buscarPostulacion('p.id_postulacion = ? AND p.id_voluntario = ?', [req.params.id, req.session.usuario.id_voluntario]);
      if (!p) return res.status(404).json({ error: 'Postulación no encontrada' });
      if (!p.id_asistencia) return res.status(409).json({ error: 'Primero tienes que marcar tu llegada' });
      if (p.hora_salida) return res.status(409).json({ error: 'Ya marcaste tu salida' });

      await pool.query(SQL_SALIDA, [req.body.observaciones, p.id_asistencia]);
      const [[{ horas }]] = await pool.query('SELECT horas FROM asistencia WHERE id_asistencia = ?', [p.id_asistencia]);
      const total = Number(horas).toFixed(2);

      await registrarEvento('asistencia_salida', req.session.usuario, { id_postulacion: p.id_postulacion, horas: Number(horas) }, req.ip);
      await notificarTrabajador(p.id_encargado, 'Salida de voluntario',
        `${p.voluntario} marcó su salida de "${p.tarea}" a las ${horaActual()}: ${total} horas.`,
        `GestionEmergencia.html?id=${p.id_emergencia}`);
      res.json({ ok: true, horas: Number(horas), mensaje: `Turno terminado: ${total} horas registradas.` });
    } catch (error) {
      console.error('Error en POST /api/voluntario/postulaciones/:id/salida:', error);
      res.status(500).json({ error: 'No se pudo registrar la salida' });
    }
  }
);

// Función para que la organización cierre el turno de un voluntario que olvidó marcar su salida
router.post(
  '/organizacion/postulaciones/:id/salida',
  requiereSesion, requiereRol('organizacion'),
  param('id').isInt({ min: 1 }).toInt(),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Postulación inválida' });
    const usuario = req.session.usuario;
    if (!usuario.permisos || !usuario.permisos.gestionar) return res.status(403).json({ error: 'Tu cargo no permite registrar asistencia' });
    try {
      const p = await buscarPostulacion('p.id_postulacion = ? AND o.id_organizacion = ?', [req.params.id, usuario.id_organizacion]);
      if (!p) return res.status(404).json({ error: 'Postulación no encontrada' });
      if (!p.id_asistencia) return res.status(409).json({ error: 'El voluntario no ha marcado su llegada' });
      if (p.hora_salida) return res.status(409).json({ error: 'La salida ya estaba registrada' });

      await pool.query(SQL_SALIDA, [`Salida registrada por ${usuario.nombre}`, p.id_asistencia]);
      const [[{ horas }]] = await pool.query('SELECT horas FROM asistencia WHERE id_asistencia = ?', [p.id_asistencia]);
      await registrarEvento('asistencia_salida', usuario, { id_postulacion: p.id_postulacion, horas: Number(horas) }, req.ip);
      await notificarVoluntario(p.id_voluntario, 'Turno cerrado',
        `${usuario.nombre} cerró tu turno en "${p.tarea}": ${Number(horas).toFixed(2)} horas.`);
      res.json({ ok: true, horas: Number(horas), mensaje: `Salida registrada: ${Number(horas).toFixed(2)} horas` });
    } catch (error) {
      console.error('Error en POST /api/organizacion/postulaciones/:id/salida:', error);
      res.status(500).json({ error: 'No se pudo registrar la salida' });
    }
  }
);

module.exports = router;
