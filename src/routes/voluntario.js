// Rutas del voluntario que inició sesión: su panel y sus postulaciones (T07).
//   GET  /api/voluntario/panel                         → EmergenciasVoluntariado.html y PerfilVoluntariado.html
//   POST /api/voluntario/postulaciones                 → postular a una tarea
//   POST /api/voluntario/postulaciones/:id/cancelar    → cancelar una postulación
// El id del voluntario SIEMPRE sale de la sesión, nunca de la URL:
// así nadie puede ver el panel de otra persona cambiando un número.
const express = require('express');
const { pool } = require('../db/mysql');
const { body, param, validationResult } = require('express-validator');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { formularios, respuestas, leerMongo } = require('../db/mongo');
const { registrarEvento } = require('../utils/auditoria');
const { notificarTrabajador } = require('../utils/notificaciones');

const router = express.Router();
router.use('/voluntario', requiereSesion, requiereRol('voluntario'));

// Función para los voluntarios: datos de su panel
router.get('/voluntario/panel', async (req, res) => {
  const idVoluntario = req.session.usuario.id_voluntario;
  try {
    const [[perfil]] = await pool.query(
      `SELECT v.rut, v.nombres, v.apellido_paterno, v.apellido_materno, v.fecha_nacimiento,
              v.telefono, v.dias_disponibles, v.puede_trasladarse,
              v.contacto_emergencia, v.telefono_emergencia,
              co.nombre AS comuna, u.correo, u.fecha_creacion
         FROM voluntariado v
         JOIN usuario u ON u.id_usuario = v.id_usuario
         JOIN comuna co ON co.id_comuna = v.id_comuna
        WHERE v.id_voluntario = ?`,
      [idVoluntario]
    );

    const [habilidades] = await pool.query(
      `SELECT h.nombre, h.categoria
         FROM voluntario_habilidad vh JOIN habilidad h ON h.id_habilidad = vh.id_habilidad
        WHERE vh.id_voluntario = ? ORDER BY h.nombre`,
      [idVoluntario]
    );

    // La ficha médica es del propio voluntario: él sí puede verla
    const [[ficha]] = await pool.query(
      `SELECT alergias, enfermedades, medicamentos, grupo_sanguineo, limitaciones
         FROM ficha_medica WHERE id_voluntario = ?`,
      [idVoluntario]
    );

    const [[estadisticas]] = await pool.query(
      `SELECT
         (SELECT COALESCE(SUM(a.horas), 0) FROM asistencia a JOIN postulacion p ON p.id_postulacion = a.id_postulacion
           WHERE p.id_voluntario = ?) AS horas,
         (SELECT COUNT(DISTINCT t.id_emergencia) FROM asistencia a
            JOIN postulacion p ON p.id_postulacion = a.id_postulacion
            JOIN tarea t ON t.id_tarea = p.id_tarea
           WHERE p.id_voluntario = ?) AS emergencias,
         (SELECT COUNT(*) FROM postulacion WHERE id_voluntario = ? AND estado = 'pendiente') AS pendientes,
         (SELECT COUNT(*) FROM postulacion WHERE id_voluntario = ? AND estado = 'aceptada') AS aceptadas,
         (SELECT COUNT(*) FROM postulacion WHERE id_voluntario = ?) AS total`,
      [idVoluntario, idVoluntario, idVoluntario, idVoluntario, idVoluntario]
    );

    // Todas sus postulaciones (la tabla "Mis postulaciones")
    const [postulaciones] = await pool.query(
      `SELECT p.id_postulacion AS id, p.estado, p.motivo_rechazo, p.fecha_postulacion,
              t.titulo AS tarea, t.horario_inicio, t.horario_termino,
              e.id_emergencia, e.titulo AS emergencia, e.gravedad, e.estado AS estado_emergencia,
              co.nombre AS comuna, o.nombre AS organizacion,
              a.hora_ingreso, a.hora_salida, a.horas,
              (NOW() >= DATE_SUB(t.horario_inicio, INTERVAL 2 HOUR) AND NOW() <= t.horario_termino) AS puede_llegar
         FROM postulacion p
         LEFT JOIN asistencia a ON a.id_postulacion = p.id_postulacion
         JOIN tarea t        ON t.id_tarea = p.id_tarea
         JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
         JOIN comuna co      ON co.id_comuna = e.id_comuna
         JOIN organizacion o ON o.id_organizacion = e.id_organizacion
        WHERE p.id_voluntario = ?
        ORDER BY p.fecha_postulacion DESC`,
      [idVoluntario]
    );

    // Turno activo: el que está en curso, o si no, la próxima tarea ACEPTADA que todavía no termina
    const [[activa]] = await pool.query(
      `SELECT p.id_postulacion, e.id_emergencia, e.titulo AS emergencia, e.gravedad, e.punto_encuentro,
              e.referencia_acceso, co.nombre AS comuna, o.nombre AS organizacion,
              t.titulo AS tarea, t.instrucciones, t.horario_inicio, t.horario_termino,
              CONCAT(tr.nombres, ' ', tr.apellido_paterno) AS encargado, tr.telefono AS telefono_encargado,
              a.hora_ingreso, a.hora_salida
         FROM postulacion p
         JOIN tarea t        ON t.id_tarea = p.id_tarea
         JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
         JOIN comuna co      ON co.id_comuna = e.id_comuna
         JOIN organizacion o ON o.id_organizacion = e.id_organizacion
         JOIN trabajador_organizacion tr ON tr.id_trabajador_organizacion = e.id_encargado
         LEFT JOIN asistencia a ON a.id_postulacion = p.id_postulacion
        WHERE p.id_voluntario = ? AND p.estado = 'aceptada'
          AND a.hora_salida IS NULL
          AND ((e.estado = 'activa' AND t.horario_termino > NOW()) OR a.hora_ingreso IS NOT NULL)
        ORDER BY (a.hora_ingreso IS NULL), t.horario_inicio
        LIMIT 1`,
      [idVoluntario]
    );
    if (activa) activa.instrucciones = activa.instrucciones ? activa.instrucciones.split('\n').filter(Boolean) : [];

    // Advertencias por atraso y organizaciones donde quedó bloqueado
    const [advertencias] = await pool.query(
      `SELECT o.nombre AS organizacion, COUNT(*) AS total, MAX(ad.fecha) AS ultima,
              (SELECT b.motivo FROM voluntario_bloqueado b
                WHERE b.id_voluntario = ad.id_voluntario AND b.id_organizacion = ad.id_organizacion) AS bloqueo
         FROM advertencia ad JOIN organizacion o ON o.id_organizacion = ad.id_organizacion
        WHERE ad.id_voluntario = ?
        GROUP BY ad.id_voluntario, ad.id_organizacion, o.nombre
        ORDER BY ultima DESC`,
      [idVoluntario]
    );

    // Historial: turnos con salida registrada (horas ya contadas)
    const [historial] = await pool.query(
      `SELECT e.titulo AS emergencia, t.titulo AS tarea, o.nombre AS organizacion, co.nombre AS comuna,
              a.hora_ingreso, a.hora_salida, a.horas
         FROM asistencia a
         JOIN postulacion p  ON p.id_postulacion = a.id_postulacion
         JOIN tarea t        ON t.id_tarea = p.id_tarea
         JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
         JOIN comuna co      ON co.id_comuna = e.id_comuna
         JOIN organizacion o ON o.id_organizacion = e.id_organizacion
        WHERE p.id_voluntario = ? AND a.hora_salida IS NOT NULL
        ORDER BY a.hora_ingreso DESC`,
      [idVoluntario]
    );

    res.json({
      perfil: { ...perfil, habilidades, ficha: ficha || null },
      estadisticas: { ...estadisticas, horas: Number(estadisticas.horas) },
      activa: activa || null,
      postulaciones: postulaciones.map((p) => ({ ...p, puede_llegar: !!p.puede_llegar })),
      advertencias,
      historial: historial.map((h) => ({ ...h, horas: Number(h.horas) }))
    });
  } catch (error) {
    console.error('Error en GET /api/voluntario/panel:', error);
    res.status(500).json({ error: 'No se pudo cargar tu panel' });
  }
});

// Revisa las respuestas del formulario extra de la emergencia (MongoDB)
function revisarRespuestas(preguntas, enviadas) {
  const limpias = {};
  for (const pregunta of preguntas) {
    let valor = enviadas[pregunta.clave];
    valor = valor === undefined || valor === null ? '' : String(valor).trim();
    if (!valor) {
      if (pregunta.obligatoria) return { error: `Responde la pregunta: "${pregunta.texto}"` };
      continue;
    }
    if (pregunta.tipo === 'si_no' && !['Sí', 'No'].includes(valor)) return { error: `Respuesta no válida en: "${pregunta.texto}"` };
    if (pregunta.tipo === 'opcion' && !(pregunta.opciones || []).includes(valor)) return { error: `Respuesta no válida en: "${pregunta.texto}"` };
    if (valor.length > 300) return { error: `La respuesta a "${pregunta.texto}" es muy larga (máximo 300 caracteres)` };
    limpias[pregunta.clave] = valor;
  }
  return { limpias };
}

// Función para que el voluntario postule a una tarea
router.post(
  '/voluntario/postulaciones',
  body('id_tarea').isInt({ min: 1 }).toInt(),
  body('respuestas').optional({ values: 'null' }).isObject(),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Tarea inválida' });
    const idVoluntario = req.session.usuario.id_voluntario;
    const idTarea = req.body.id_tarea;

    try {
      const [[tarea]] = await pool.query(
        `SELECT t.id_tarea, t.id_emergencia, t.cupos_requeridos, t.horario_inicio, t.horario_termino,
                t.requisito_obligatorio, t.id_habilidad, h.nombre AS habilidad,
                e.estado AS estado_emergencia, o.estado_verificado, e.id_encargado, e.titulo AS emergencia, t.titulo,
                (SELECT motivo FROM voluntario_bloqueado b
                  WHERE b.id_voluntario = ? AND b.id_organizacion = e.id_organizacion) AS bloqueo,
                (t.horario_termino <= NOW()) AS terminada,
                (SELECT COUNT(*) FROM postulacion p WHERE p.id_tarea = t.id_tarea AND p.estado = 'aceptada') AS aceptados
           FROM tarea t
           JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
           JOIN organizacion o ON o.id_organizacion = e.id_organizacion
           JOIN habilidad h    ON h.id_habilidad = t.id_habilidad
          WHERE t.id_tarea = ?`,
        [idVoluntario, idTarea]
      );
      if (!tarea || !['activa', 'cerrada'].includes(tarea.estado_emergencia) || tarea.estado_verificado !== 'verificado') {
        return res.status(404).json({ error: 'La tarea no existe' });
      }
      if (tarea.estado_emergencia !== 'activa') return res.status(409).json({ error: 'Esta emergencia ya está cerrada' });
      if (tarea.bloqueo) return res.status(403).json({ error: `No puedes postular a las emergencias de esta organización (${tarea.bloqueo})` });
      if (tarea.terminada) return res.status(409).json({ error: 'Esta tarea ya terminó' });
      if (Number(tarea.aceptados) >= tarea.cupos_requeridos) return res.status(409).json({ error: 'Los cupos de esta tarea ya están completos' });

      // Si la habilidad es obligatoria, el voluntario debe tenerla en su perfil
      if (tarea.requisito_obligatorio) {
        const [[tiene]] = await pool.query(
          'SELECT 1 AS si FROM voluntario_habilidad WHERE id_voluntario = ? AND id_habilidad = ?',
          [idVoluntario, tarea.id_habilidad]
        );
        if (!tiene) return res.status(409).json({ error: `Esta tarea exige la habilidad "${tarea.habilidad}". Agrégala a tu perfil para postular.` });
      }

      // ¿Ya postuló antes a esta misma tarea?
      const [[anterior]] = await pool.query(
        'SELECT id_postulacion, estado FROM postulacion WHERE id_voluntario = ? AND id_tarea = ?',
        [idVoluntario, idTarea]
      );
      if (anterior && anterior.estado !== 'cancelada') {
        return res.status(409).json({ error: 'Ya postulaste a esta tarea' });
      }

      // No puede estar en dos turnos al mismo tiempo. Solo se revisa en turnos de un día (24 h o menos):
      // una tarea de varios días es un rango en que se necesita gente, no un turno continuo.
      const [[choque]] = await pool.query(
        `SELECT t.titulo FROM postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
          WHERE p.id_voluntario = ? AND p.estado IN ('pendiente', 'aceptada') AND t.id_tarea <> ?
            AND TIMESTAMPDIFF(HOUR, ?, ?) <= 24
            AND TIMESTAMPDIFF(HOUR, t.horario_inicio, t.horario_termino) <= 24
            AND t.horario_inicio < ? AND t.horario_termino > ?
          LIMIT 1`,
        [idVoluntario, idTarea, tarea.horario_inicio, tarea.horario_termino, tarea.horario_termino, tarea.horario_inicio]
      );
      if (choque) return res.status(409).json({ error: `Ya tienes la tarea "${choque.titulo}" en ese mismo horario` });

      // Preguntas extra de la emergencia (si Mongo no responde, se postula sin ellas)
      const formulario = await leerMongo(
        async () => (await formularios()).findOne({ id_emergencia: tarea.id_emergencia }, { projection: { preguntas: 1 } }),
        null
      );
      const preguntas = (formulario && formulario.preguntas) || [];
      const { error, limpias } = revisarRespuestas(preguntas, req.body.respuestas || {});
      if (error) return res.status(400).json({ error });

      let idPostulacion;
      if (anterior) {
        idPostulacion = anterior.id_postulacion;
        await pool.query(
          `UPDATE postulacion SET estado = 'pendiente', motivo_rechazo = NULL, revisada_por = NULL,
                  fecha_postulacion = NOW() WHERE id_postulacion = ?`,
          [idPostulacion]
        );
      } else {
        const [resultado] = await pool.query(
          'INSERT INTO postulacion(id_voluntario, id_tarea) VALUES (?, ?)',
          [idVoluntario, idTarea]
        );
        idPostulacion = resultado.insertId;
      }

      // Guarda las respuestas en MongoDB y une el documento con la postulación
      if (preguntas.length) {
        await leerMongo(async () => {
          const coleccion = await respuestas();
          const r = await coleccion.findOneAndUpdate(
            { id_postulacion: idPostulacion },
            { $set: { id_postulacion: idPostulacion, id_voluntario: idVoluntario, id_emergencia: tarea.id_emergencia, respuestas: limpias, fecha: new Date() } },
            { upsert: true, returnDocument: 'after' }
          );
          const documento = r && r.value !== undefined ? r.value : r;
          if (documento && documento._id) {
            await pool.query('UPDATE postulacion SET id_respuesta = ? WHERE id_postulacion = ?', [documento._id.toString(), idPostulacion]);
          }
        }, null);
      }

      await registrarEvento('postulacion', { id: req.session.usuario.id, rol: 'voluntario' }, { id_postulacion: idPostulacion, id_tarea: idTarea }, req.ip);
      await notificarTrabajador(tarea.id_encargado, 'Nueva postulación',
        `${req.session.usuario.nombre} postuló a "${tarea.titulo}" en "${tarea.emergencia}".`,
        `GestionEmergencia.html?id=${tarea.id_emergencia}`);
      res.status(201).json({ ok: true, id_postulacion: idPostulacion, mensaje: 'Postulación enviada. La organización la revisará pronto.' });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya postulaste a esta tarea' });
      console.error('Error en POST /api/voluntario/postulaciones:', error);
      res.status(500).json({ error: 'No se pudo enviar la postulación' });
    }
  }
);

// Función para que el voluntario cancele su postulación (antes de que empiece la tarea)
router.post(
  '/voluntario/postulaciones/:id/cancelar',
  param('id').isInt({ min: 1 }).toInt(),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Postulación inválida' });
    const idVoluntario = req.session.usuario.id_voluntario;
    try {
      const [[postulacion]] = await pool.query(
        `SELECT p.estado, (t.horario_inicio <= NOW()) AS empezada
           FROM postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
          WHERE p.id_postulacion = ? AND p.id_voluntario = ?`,
        [req.params.id, idVoluntario]
      );
      if (!postulacion) return res.status(404).json({ error: 'Postulación no encontrada' });
      if (!['pendiente', 'aceptada'].includes(postulacion.estado)) {
        return res.status(409).json({ error: 'Esta postulación ya no se puede cancelar' });
      }
      if (postulacion.empezada) return res.status(409).json({ error: 'La tarea ya empezó: avisa directamente al encargado' });

      await pool.query("UPDATE postulacion SET estado = 'cancelada' WHERE id_postulacion = ? AND id_voluntario = ? AND estado IN ('pendiente', 'aceptada')", [req.params.id, idVoluntario]);
      await registrarEvento('postulacion_cancelada', { id: req.session.usuario.id, rol: 'voluntario' }, { id_postulacion: req.params.id }, req.ip);
      res.json({ ok: true, mensaje: 'Postulación cancelada' });
    } catch (error) {
      console.error('Error en POST /api/voluntario/postulaciones/:id/cancelar:', error);
      res.status(500).json({ error: 'No se pudo cancelar la postulación' });
    }
  }
);

module.exports = router;
