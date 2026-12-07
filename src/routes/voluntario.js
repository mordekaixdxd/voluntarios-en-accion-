// Datos del voluntario que inició sesión (solo LECTURA por ahora).
//   GET /api/voluntario/panel  → EmergenciasVoluntariado.html y PerfilVoluntariado.html
// El id del voluntario SIEMPRE sale de la sesión, nunca de la URL:
// así nadie puede ver el panel de otra persona cambiando un número.
const express = require('express');
const { pool } = require('../db/mysql');
const { requiereSesion, requiereRol } = require('../middlewares/auth');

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
              co.nombre AS comuna, o.nombre AS organizacion
         FROM postulacion p
         JOIN tarea t        ON t.id_tarea = p.id_tarea
         JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
         JOIN comuna co      ON co.id_comuna = e.id_comuna
         JOIN organizacion o ON o.id_organizacion = e.id_organizacion
        WHERE p.id_voluntario = ?
        ORDER BY p.fecha_postulacion DESC`,
      [idVoluntario]
    );

    // Emergencia activa: la próxima tarea ACEPTADA que todavía no termina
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
          AND e.estado = 'activa' AND t.horario_termino > NOW()
          AND (a.hora_salida IS NULL)
        ORDER BY t.horario_inicio
        LIMIT 1`,
      [idVoluntario]
    );
    if (activa) activa.instrucciones = activa.instrucciones ? activa.instrucciones.split('\n').filter(Boolean) : [];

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
      postulaciones,
      historial: historial.map((h) => ({ ...h, horas: Number(h.horas) }))
    });
  } catch (error) {
    console.error('Error en GET /api/voluntario/panel:', error);
    res.status(500).json({ error: 'No se pudo cargar tu panel' });
  }
});

module.exports = router;
