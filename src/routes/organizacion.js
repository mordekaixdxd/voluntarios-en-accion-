// Datos para el equipo de una organización (solo LECTURA por ahora).
//   GET /api/organizacion/panel                    → PanelOrganizacion.html
//   GET /api/organizacion/emergencias/:id/gestion  → GestionEmergencia.html
//   GET /api/organizacion/equipo                   → PublicarEmergencia.html (elegir encargado)
// La organización SIEMPRE sale de la sesión: un trabajador solo ve lo de su organización.
const express = require('express');
const { param, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { respuestas, formularios, leerMongo } = require('../db/mongo');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');

const router = express.Router();
router.use('/organizacion', requiereSesion, requiereRol('organizacion'));

const lista = (texto) => (texto ? texto.split('|') : []);

// Habilidades de un voluntario como texto "A|B|C"
const HABILIDADES_VOL = `(SELECT GROUP_CONCAT(h.nombre ORDER BY h.nombre SEPARATOR '|')
                            FROM voluntario_habilidad vh JOIN habilidad h ON h.id_habilidad = vh.id_habilidad
                           WHERE vh.id_voluntario = v.id_voluntario)`;

router.get('/organizacion/panel', async (req, res) => {
  const { id_organizacion: idOrg, id_trabajador_organizacion: idTrabajador } = req.session.usuario;
  try {
    const [[organizacion]] = await pool.query(
      `SELECT o.nombre, o.razon_social, o.rut, o.tipo, o.telefono, o.direccion, o.estado_verificado,
              o.fecha_verificacion, co.nombre AS comuna
         FROM organizacion o JOIN comuna co ON co.id_comuna = o.id_comuna
        WHERE o.id_organizacion = ?`,
      [idOrg]
    );

    const [[miembro]] = await pool.query(
      `SELECT CONCAT(t.nombres, ' ', t.apellido_paterno) AS nombre, c.nombre AS cargo,
              c.puede_publicar, c.puede_gestionar, c.puede_administrar_equipo
         FROM trabajador_organizacion t JOIN tipo_cargo c ON c.id_tipo_cargo = t.id_tipo_cargo
        WHERE t.id_trabajador_organizacion = ?`,
      [idTrabajador]
    );

    const [[kpis]] = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM emergencia WHERE id_organizacion = ? AND estado = 'activa') AS emergencias_activas,
         (SELECT COUNT(*) FROM postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
            JOIN emergencia e ON e.id_emergencia = t.id_emergencia
           WHERE e.id_organizacion = ? AND p.estado = 'pendiente') AS pendientes,
         (SELECT COUNT(DISTINCT p.id_voluntario) FROM postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
            JOIN emergencia e ON e.id_emergencia = t.id_emergencia
           WHERE e.id_organizacion = ? AND p.estado = 'aceptada' AND e.estado = 'activa') AS voluntarios_activos,
         (SELECT COALESCE(SUM(a.horas), 0) FROM asistencia a JOIN postulacion p ON p.id_postulacion = a.id_postulacion
            JOIN tarea t ON t.id_tarea = p.id_tarea JOIN emergencia e ON e.id_emergencia = t.id_emergencia
           WHERE e.id_organizacion = ?) AS horas`,
      [idOrg, idOrg, idOrg, idOrg]
    );

    const [emergencias] = await pool.query(
      `SELECT e.id_emergencia AS id, e.titulo, e.gravedad, e.estado, e.fecha_inicio, e.fecha_termino,
              ce.nombre AS clasificacion, ce.icono, co.nombre AS comuna,
              CONCAT(t.nombres, ' ', t.apellido_paterno) AS encargado,
              (SELECT COALESCE(SUM(ta.cupos_requeridos), 0) FROM tarea ta WHERE ta.id_emergencia = e.id_emergencia) AS cupos,
              (SELECT COUNT(*) FROM postulacion p JOIN tarea ta ON ta.id_tarea = p.id_tarea
                WHERE ta.id_emergencia = e.id_emergencia AND p.estado = 'aceptada') AS ocupados,
              (SELECT COUNT(*) FROM postulacion p JOIN tarea ta ON ta.id_tarea = p.id_tarea
                WHERE ta.id_emergencia = e.id_emergencia AND p.estado = 'pendiente') AS pendientes
         FROM emergencia e
         JOIN clasificacion_emergencia ce ON ce.id_clasificacion_emergencia = e.id_clasificacion_emergencia
         JOIN comuna co ON co.id_comuna = e.id_comuna
         JOIN trabajador_organizacion t ON t.id_trabajador_organizacion = e.id_encargado
        WHERE e.id_organizacion = ?
        ORDER BY FIELD(e.estado, 'activa', 'borrador', 'cerrada'), FIELD(e.gravedad, 'alta', 'media', 'baja'), e.fecha_inicio DESC`,
      [idOrg]
    );

    // Últimos postulantes pendientes de todas las emergencias de la organización
    const [postulantes] = await pool.query(
      `SELECT p.id_postulacion AS id, p.fecha_postulacion,
              CONCAT(v.nombres, ' ', v.apellido_paterno) AS nombre, co.nombre AS comuna,
              TIMESTAMPDIFF(YEAR, v.fecha_nacimiento, CURDATE()) AS edad,
              t.titulo AS tarea, e.id_emergencia, e.titulo AS emergencia,
              ${HABILIDADES_VOL} AS habilidades
         FROM postulacion p
         JOIN voluntariado v ON v.id_voluntario = p.id_voluntario
         JOIN comuna co      ON co.id_comuna = v.id_comuna
         JOIN tarea t        ON t.id_tarea = p.id_tarea
         JOIN emergencia e   ON e.id_emergencia = t.id_emergencia
        WHERE e.id_organizacion = ? AND p.estado = 'pendiente'
        ORDER BY p.fecha_postulacion DESC
        LIMIT 5`,
      [idOrg]
    );

    res.json({
      organizacion,
      miembro: {
        nombre: miembro.nombre,
        cargo: miembro.cargo,
        permisos: {
          publicar: !!miembro.puede_publicar,
          gestionar: !!miembro.puede_gestionar,
          equipo: !!miembro.puede_administrar_equipo
        }
      },
      kpis: { ...kpis, horas: Number(kpis.horas) },
      emergencias: emergencias.map((e) => ({ ...e, cupos: Number(e.cupos) })),
      postulantes: postulantes.map((p) => ({ ...p, habilidades: lista(p.habilidades) }))
    });
  } catch (error) {
    console.error('Error en GET /api/organizacion/panel:', error);
    res.status(500).json({ error: 'No se pudo cargar el panel' });
  }
});

router.get('/organizacion/emergencias/:id/gestion', param('id').isInt({ min: 1 }).toInt(), async (req, res) => {
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Emergencia inválida' });
  const id = req.params.id;
  const idOrg = req.session.usuario.id_organizacion;
  try {
    // La condición "id_organizacion = ?" impide ver emergencias de OTRA organización
    const [[emergencia]] = await pool.query(
      `SELECT e.id_emergencia AS id, e.titulo, e.gravedad, e.estado, e.descripcion, e.punto_encuentro,
              e.fecha_inicio, e.fecha_termino, e.fecha_publicacion, ce.nombre AS clasificacion, ce.icono,
              co.nombre AS comuna, o.nombre AS organizacion,
              CONCAT(t.nombres, ' ', t.apellido_paterno) AS encargado, t.telefono AS telefono_encargado
         FROM emergencia e
         JOIN organizacion o ON o.id_organizacion = e.id_organizacion
         JOIN clasificacion_emergencia ce ON ce.id_clasificacion_emergencia = e.id_clasificacion_emergencia
         JOIN comuna co ON co.id_comuna = e.id_comuna
         JOIN trabajador_organizacion t ON t.id_trabajador_organizacion = e.id_encargado
        WHERE e.id_emergencia = ? AND e.id_organizacion = ?`,
      [id, idOrg]
    );
    if (!emergencia) {
      await registrarEvento('acceso_denegado', req.session.usuario, { ruta: req.originalUrl }, req.ip);
      return res.status(404).json({ error: 'Emergencia no encontrada' });
    }

    const [tareas] = await pool.query(
      `SELECT t.id_tarea AS id, t.titulo, t.cupos_requeridos AS cupos, t.horario_inicio, t.horario_termino,
              (SELECT COUNT(*) FROM postulacion p WHERE p.id_tarea = t.id_tarea AND p.estado = 'aceptada') AS ocupados,
              (SELECT COUNT(*) FROM postulacion p WHERE p.id_tarea = t.id_tarea AND p.estado = 'pendiente') AS pendientes
         FROM tarea t WHERE t.id_emergencia = ? ORDER BY t.horario_inicio, t.id_tarea`,
      [id]
    );

    // Teléfono y ficha médica solo de los ACEPTADOS (minimización de datos, Ley 19.628)
    const [postulaciones] = await pool.query(
      `SELECT p.id_postulacion AS id, p.estado, p.motivo_rechazo, p.fecha_postulacion, p.id_respuesta,
              t.id_tarea, t.titulo AS tarea,
              v.id_voluntario, CONCAT(v.nombres, ' ', v.apellido_paterno, ' ', v.apellido_materno) AS nombre,
              TIMESTAMPDIFF(YEAR, v.fecha_nacimiento, CURDATE()) AS edad, v.puede_trasladarse,
              co.nombre AS comuna,
              IF(p.estado = 'aceptada', v.rut, NULL) AS rut,
              IF(p.estado = 'aceptada', v.telefono, NULL) AS telefono,
              IF(p.estado = 'aceptada', v.contacto_emergencia, NULL) AS contacto_emergencia,
              IF(p.estado = 'aceptada', v.telefono_emergencia, NULL) AS telefono_emergencia,
              IF(p.estado = 'aceptada', f.alergias, NULL) AS alergias,
              IF(p.estado = 'aceptada', f.grupo_sanguineo, NULL) AS grupo_sanguineo,
              IF(p.estado = 'aceptada', f.limitaciones, NULL) AS limitaciones,
              a.hora_ingreso, a.hora_salida, a.horas,
              ${HABILIDADES_VOL} AS habilidades
         FROM postulacion p
         JOIN tarea t        ON t.id_tarea = p.id_tarea
         JOIN voluntariado v ON v.id_voluntario = p.id_voluntario
         JOIN comuna co      ON co.id_comuna = v.id_comuna
         LEFT JOIN ficha_medica f ON f.id_voluntario = v.id_voluntario
         LEFT JOIN asistencia a   ON a.id_postulacion = p.id_postulacion
        WHERE t.id_emergencia = ?
        ORDER BY FIELD(p.estado, 'pendiente', 'aceptada', 'rechazada', 'cancelada'), p.fecha_postulacion`,
      [id]
    );

    // Respuestas del formulario (MongoDB) unidas a cada postulación
    const docs = await leerMongo(async () => (await respuestas()).find({ id_emergencia: id }).toArray(), []);
    const form = await leerMongo(async () => (await formularios()).findOne({ id_emergencia: id }), null);
    const textoPregunta = {};
    (form ? form.preguntas : []).forEach((p) => { textoPregunta[p.clave] = p.texto; });
    const respuestasPorPostulacion = {};
    docs.forEach((d) => {
      respuestasPorPostulacion[d.id_postulacion] = Object.entries(d.respuestas || {}).map(([clave, valor]) => ({
        pregunta: textoPregunta[clave] || clave,
        respuesta: valor
      }));
    });

    const cuenta = (estado) => postulaciones.filter((p) => p.estado === estado).length;
    res.json({
      emergencia,
      kpis: {
        cupos: tareas.reduce((s, t) => s + t.cupos, 0),
        aceptados: cuenta('aceptada'),
        pendientes: cuenta('pendiente'),
        rechazados: cuenta('rechazada'),
        presentes: postulaciones.filter((p) => p.hora_ingreso && !p.hora_salida).length
      },
      tareas,
      postulaciones: postulaciones.map(({ id_respuesta, ...p }) => ({
        ...p,
        horas: p.horas === null ? null : Number(p.horas),
        habilidades: lista(p.habilidades),
        respuestas: respuestasPorPostulacion[p.id] || []
      }))
    });
  } catch (error) {
    console.error('Error en GET /api/organizacion/emergencias/:id/gestion:', error);
    res.status(500).json({ error: 'No se pudo cargar la gestión de la emergencia' });
  }
});

router.get('/organizacion/equipo', async (req, res) => {
  try {
    const [equipo] = await pool.query(
      `SELECT t.id_trabajador_organizacion AS id, CONCAT(t.nombres, ' ', t.apellido_paterno, ' ', t.apellido_materno) AS nombre,
              t.telefono, c.nombre AS cargo, u.correo
         FROM trabajador_organizacion t
         JOIN tipo_cargo c ON c.id_tipo_cargo = t.id_tipo_cargo
         JOIN usuario u    ON u.id_usuario = t.id_usuario
        WHERE t.id_organizacion = ? AND t.activo = TRUE
        ORDER BY c.id_tipo_cargo, t.nombres`,
      [req.session.usuario.id_organizacion]
    );
    res.json({ yo: req.session.usuario.id_trabajador_organizacion, equipo });
  } catch (error) {
    console.error('Error en GET /api/organizacion/equipo:', error);
    res.status(500).json({ error: 'No se pudo cargar el equipo' });
  }
});

module.exports = router;
