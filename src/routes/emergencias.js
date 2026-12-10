// Emergencias visibles para los voluntarios (solo LECTURA por ahora).
//   GET /api/emergencias          → listado con filtros (ExplorarEmergencia.html)
//   GET /api/emergencias/:id      → detalle con tareas (DetalleEmergencia.html)
const express = require('express');
const { query, param, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { formularios, leerMongo } = require('../db/mongo');

const router = express.Router();

// Subconsultas reutilizadas: cupos totales, cupos tomados (aceptados) y habilidades pedidas
const CUPOS = `(SELECT COALESCE(SUM(t.cupos_requeridos), 0) FROM tarea t WHERE t.id_emergencia = e.id_emergencia)`;
const OCUPADOS = `(SELECT COUNT(*) FROM postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
                    WHERE t.id_emergencia = e.id_emergencia AND p.estado = 'aceptada')`;
const NUM_TAREAS = `(SELECT COUNT(*) FROM tarea t WHERE t.id_emergencia = e.id_emergencia)`;
const HABILIDADES = `(SELECT GROUP_CONCAT(DISTINCT h.nombre ORDER BY h.nombre SEPARATOR '|')
                        FROM tarea t
                        JOIN habilidad h ON h.id_habilidad = t.id_habilidad
                       WHERE t.id_emergencia = e.id_emergencia)`;

// Convierte "a|b|c" en una lista
const lista = (texto) => (texto ? texto.split('|') : []);

// Listado: solo emergencias ACTIVAS, vigentes y de organizaciones VERIFICADAS
router.get(
  '/emergencias',
  query('comuna').optional({ values: 'falsy' }).isInt({ min: 1 }).toInt(),
  query('habilidad').optional({ values: 'falsy' }).isInt({ min: 1 }).toInt(),
  query('gravedad').optional({ values: 'falsy' }).isIn(['critica', 'alta', 'media', 'baja']),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Filtros inválidos' });
    const { comuna, habilidad, gravedad } = req.query;

    // Los filtros se agregan como "?" (nunca se pega el texto del usuario en el SQL)
    const condiciones = [];
    const valores = [];
    if (comuna) { condiciones.push('e.id_comuna = ?'); valores.push(comuna); }
    if (gravedad) { condiciones.push('e.gravedad = ?'); valores.push(gravedad); }
    if (habilidad) {
      condiciones.push(`EXISTS (SELECT 1 FROM tarea t
                                 WHERE t.id_emergencia = e.id_emergencia AND t.id_habilidad = ?)`);
      valores.push(habilidad);
    }

    try {
      const [filas] = await pool.query(
        `SELECT e.id_emergencia AS id, e.titulo, e.gravedad, e.descripcion,
                e.fecha_inicio, e.fecha_termino, e.fecha_publicacion,
                ce.nombre AS clasificacion, ce.icono,
                co.nombre AS comuna, o.nombre AS organizacion,
                ${CUPOS} AS cupos, ${OCUPADOS} AS ocupados, ${NUM_TAREAS} AS tareas, ${HABILIDADES} AS habilidades
           FROM emergencia e
           JOIN organizacion o              ON o.id_organizacion = e.id_organizacion
           JOIN clasificacion_emergencia ce ON ce.id_clasificacion_emergencia = e.id_clasificacion_emergencia
           JOIN comuna co                   ON co.id_comuna = e.id_comuna
          WHERE e.estado = 'activa'
            AND o.estado_verificado = 'verificado'
            AND e.fecha_termino > NOW()
            ${condiciones.length ? 'AND ' + condiciones.join(' AND ') : ''}
          ORDER BY FIELD(e.gravedad, 'critica', 'alta', 'media', 'baja'), e.fecha_inicio`,
        valores
      );
      res.json(filas.map((f) => ({ ...f, cupos: Number(f.cupos), habilidades: lista(f.habilidades) })));
    } catch (error) {
      console.error('Error en GET /api/emergencias:', error);
      res.status(500).json({ error: 'No se pudieron cargar las emergencias' });
    }
  }
);

// Detalle de una emergencia con sus tareas
router.get('/emergencias/:id', param('id').isInt({ min: 1 }).toInt(), async (req, res) => {
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Emergencia inválida' });
  const id = req.params.id;
  const sesion = req.session.usuario || null;

  try {
    const [[e]] = await pool.query(
      `SELECT e.id_emergencia AS id, e.id_organizacion, e.titulo, e.gravedad, e.estado, e.descripcion,
              e.punto_encuentro, e.referencia_acceso, e.fecha_inicio, e.fecha_termino, e.fecha_publicacion,
              ce.nombre AS clasificacion, ce.icono, co.nombre AS comuna,
              o.nombre AS organizacion, o.tipo AS tipo_organizacion, o.rut AS rut_organizacion,
              o.direccion AS direccion_organizacion, o.estado_verificado,
              CONCAT(t.nombres, ' ', t.apellido_paterno) AS encargado, t.telefono AS telefono_encargado,
              c.nombre AS cargo_encargado,
              ${CUPOS} AS cupos, ${OCUPADOS} AS ocupados
         FROM emergencia e
         JOIN organizacion o              ON o.id_organizacion = e.id_organizacion
         JOIN clasificacion_emergencia ce ON ce.id_clasificacion_emergencia = e.id_clasificacion_emergencia
         JOIN comuna co                   ON co.id_comuna = e.id_comuna
         JOIN trabajador_organizacion t   ON t.id_trabajador_organizacion = e.id_encargado
         JOIN tipo_cargo c                ON c.id_tipo_cargo = t.id_tipo_cargo
        WHERE e.id_emergencia = ?`,
      [id]
    );

    // Un miembro de la organización dueña puede ver también borradores y cerradas
    const esDeMiOrganizacion = sesion && sesion.rol === 'organizacion' && e && sesion.id_organizacion === e.id_organizacion;
    const publica = e && ['activa', 'cerrada'].includes(e.estado) && e.estado_verificado === 'verificado';
    if (!e || (!publica && !esDeMiOrganizacion)) {
      return res.status(404).json({ error: 'Emergencia no encontrada' });
    }

    const [tareas] = await pool.query(
      `SELECT t.id_tarea AS id, t.titulo, t.descripcion, t.instrucciones, t.cupos_requeridos AS cupos,
              t.horario_inicio, t.horario_termino,
              IF(t.requisito_obligatorio, 'Habilidad obligatoria', NULL) AS requisitos,
              (SELECT COUNT(*) FROM postulacion p WHERE p.id_tarea = t.id_tarea AND p.estado = 'aceptada') AS ocupados,
              (SELECT h.nombre FROM habilidad h WHERE h.id_habilidad = t.id_habilidad) AS habilidades
         FROM tarea t
        WHERE t.id_emergencia = ?
        ORDER BY t.horario_inicio, t.id_tarea`,
      [id]
    );

    // Si es voluntario: a qué tareas de esta emergencia ya postuló y en qué estado van
    let misPostulaciones = [];
    if (sesion && sesion.rol === 'voluntario') {
      [misPostulaciones] = await pool.query(
        `SELECT p.id_tarea, p.estado FROM postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
          WHERE t.id_emergencia = ? AND p.id_voluntario = ?`,
        [id, sesion.id_voluntario]
      );
    }
    const aceptado = misPostulaciones.some((p) => p.estado === 'aceptada');

    // Preguntas extra del formulario (MongoDB). Si Mongo falla, la página igual carga.
    const formulario = await leerMongo(
      async () => (await formularios()).findOne({ id_emergencia: id }, { projection: { _id: 0, preguntas: 1 } }),
      null
    );

    // Privacidad: el teléfono del encargado solo lo ve el equipo de la organización
    // o un voluntario que ya fue ACEPTADO en esta emergencia.
    const verTelefono = esDeMiOrganizacion || aceptado;

    res.json({
      emergencia: {
        id: e.id,
        titulo: e.titulo,
        gravedad: e.gravedad,
        estado: e.estado,
        descripcion: e.descripcion,
        clasificacion: e.clasificacion,
        icono: e.icono,
        comuna: e.comuna,
        punto_encuentro: e.punto_encuentro,
        referencia_acceso: e.referencia_acceso,
        fecha_inicio: e.fecha_inicio,
        fecha_termino: e.fecha_termino,
        fecha_publicacion: e.fecha_publicacion,
        cupos: Number(e.cupos),
        ocupados: e.ocupados,
        organizacion: {
          nombre: e.organizacion,
          tipo: e.tipo_organizacion,
          rut: e.rut_organizacion,
          direccion: e.direccion_organizacion,
          verificada: e.estado_verificado === 'verificado'
        },
        encargado: {
          nombre: e.encargado,
          cargo: e.cargo_encargado,
          telefono: verTelefono ? e.telefono_encargado : null
        }
      },
      tareas: tareas.map((t) => ({
        ...t,
        instrucciones: t.instrucciones ? t.instrucciones.split('\n').filter(Boolean) : [],
        habilidades: lista(t.habilidades),
        mi_estado: (misPostulaciones.find((p) => p.id_tarea === t.id) || {}).estado || null
      })),
      preguntas: formulario ? formulario.preguntas : []
    });
  } catch (error) {
    console.error('Error en GET /api/emergencias/:id:', error);
    res.status(500).json({ error: 'No se pudo cargar la emergencia' });
  }
});

module.exports = router;
