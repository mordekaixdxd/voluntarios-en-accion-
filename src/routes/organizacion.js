// Rutas del equipo de una organización.
//   GET  /api/organizacion/panel                          → PanelOrganizacion.html
//   GET  /api/organizacion/emergencias/:id/gestion        → GestionEmergencia.html
//   GET  /api/organizacion/equipo                         → lista del equipo (y quién puede ser encargado)
//   POST /api/organizacion/emergencias                    → el Jefe crea una emergencia (borrador o a revisión)
//   POST /api/organizacion/emergencias/:id/enviar-revision → el Jefe manda un borrador al encargado
//   POST /api/organizacion/emergencias/:id/aprobar         → el encargado la revisa y la publica
//   POST /api/organizacion/emergencias/:id/devolver        → el encargado la devuelve con un comentario
// La organización SIEMPRE sale de la sesión: un trabajador solo ve lo de su organización.
const express = require('express');
const { param, body, validationResult } = require('express-validator');
const { pool, ahoraChile } = require('../db/mysql');
const { respuestas, formularios, leerMongo } = require('../db/mongo');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');
const { avisarEmergenciaCritica } = require('../utils/avisos');
const { notificarTrabajador, notificarVoluntario } = require('../utils/notificaciones');

const router = express.Router();
router.use('/organizacion', requiereSesion, requiereRol('organizacion'));

// Convierte "a|b|c" en una lista
const lista = (texto) => (texto ? texto.split('|') : []);

// Habilidades de un voluntario como texto "A|B|C"
const HABILIDADES_VOL = `(SELECT GROUP_CONCAT(h.nombre ORDER BY h.nombre SEPARATOR '|')
                            FROM voluntario_habilidad vh JOIN habilidad h ON h.id_habilidad = vh.id_habilidad
                           WHERE vh.id_voluntario = v.id_voluntario)`;

// Datos del panel de la organización
router.get('/organizacion/panel', async (req, res) => {
  const { id_organizacion: idOrg, id_trabajador_organizacion: idTrabajador } = req.session.usuario;
  try {
    const [[organizacion]] = await pool.query(
      `SELECT o.nombre, o.nombre_fantasia, o.razon_social, o.rut, o.tipo, o.telefono, o.direccion, o.estado_verificado,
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
              e.observacion_revision, (e.id_encargado = ?) AS soy_encargado,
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
        ORDER BY FIELD(e.estado, 'revision', 'activa', 'borrador', 'cerrada'), FIELD(e.gravedad, 'critica', 'alta', 'media', 'baja'), e.fecha_inicio DESC`,
      [idTrabajador, idOrg]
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
      emergencias: emergencias.map((e) => ({ ...e, cupos: Number(e.cupos), soy_encargado: !!e.soy_encargado })),
      postulantes: postulantes.map((p) => ({ ...p, habilidades: lista(p.habilidades) }))
    });
  } catch (error) {
    console.error('Error en GET /api/organizacion/panel:', error);
    res.status(500).json({ error: 'No se pudo cargar el panel' });
  }
});

// Datos para gestionar una emergencia (postulantes, tareas y horas)
router.get('/organizacion/emergencias/:id/gestion', param('id').isInt({ min: 1 }).toInt(), async (req, res) => {
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Emergencia inválida' });
  const id = req.params.id;
  const idOrg = req.session.usuario.id_organizacion;
  try {
    // La condición "id_organizacion = ?" impide ver emergencias de OTRA organización
    const [[emergencia]] = await pool.query(
      `SELECT e.id_emergencia AS id, e.titulo, e.gravedad, e.estado, e.descripcion, e.punto_encuentro,
              e.observacion_revision, (e.id_encargado = ?) AS soy_encargado,
              e.fecha_inicio, e.fecha_termino, e.fecha_publicacion, ce.nombre AS clasificacion, ce.icono,
              co.nombre AS comuna, o.nombre AS organizacion,
              CONCAT(t.nombres, ' ', t.apellido_paterno) AS encargado, t.telefono AS telefono_encargado
         FROM emergencia e
         JOIN organizacion o ON o.id_organizacion = e.id_organizacion
         JOIN clasificacion_emergencia ce ON ce.id_clasificacion_emergencia = e.id_clasificacion_emergencia
         JOIN comuna co ON co.id_comuna = e.id_comuna
         JOIN trabajador_organizacion t ON t.id_trabajador_organizacion = e.id_encargado
        WHERE e.id_emergencia = ? AND e.id_organizacion = ?`,
      [req.session.usuario.id_trabajador_organizacion, id, idOrg]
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

    // RUT, contacto de emergencia y ficha médica: solo quien gestiona o el encargado (un Trabajador no)
    const verDatosSensibles = !!(req.session.usuario.permisos && req.session.usuario.permisos.gestionar) || !!emergencia.soy_encargado;
    const DATOS_OCULTOS = { rut: null, contacto_emergencia: null, telefono_emergencia: null, alergias: null, grupo_sanguineo: null, limitaciones: null };

    // Cuenta postulaciones según su estado
    const cuenta = (estado) => postulaciones.filter((p) => p.estado === estado).length;
    res.json({
      emergencia: { ...emergencia, puedo_cerrar: emergencia.estado === 'activa' && (!!emergencia.soy_encargado || !!(req.session.usuario.permisos && req.session.usuario.permisos.publicar)) },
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
        ...(verDatosSensibles ? {} : DATOS_OCULTOS),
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

// Lista del equipo de la organización
router.get('/organizacion/equipo', async (req, res) => {
  try {
    const [equipo] = await pool.query(
      `SELECT t.id_trabajador_organizacion AS id, CONCAT(t.nombres, ' ', t.apellido_paterno, ' ', t.apellido_materno) AS nombre,
              t.rut, t.telefono, c.nombre AS cargo, c.puede_gestionar AS puede_revisar, u.correo,
              (SELECT GROUP_CONCAT(h.nombre ORDER BY h.nombre SEPARATOR '|')
                 FROM trabajador_habilidad th JOIN habilidad h ON h.id_habilidad = th.id_habilidad
                WHERE th.id_trabajador_organizacion = t.id_trabajador_organizacion) AS habilidades
         FROM trabajador_organizacion t
         JOIN tipo_cargo c ON c.id_tipo_cargo = t.id_tipo_cargo
         JOIN usuario u    ON u.id_usuario = t.id_usuario
        WHERE t.id_organizacion = ? AND t.activo = TRUE
        ORDER BY c.id_tipo_cargo, t.nombres`,
      [req.session.usuario.id_organizacion]
    );
    res.json({
      yo: req.session.usuario.id_trabajador_organizacion,
      equipo: equipo.map((t) => ({ ...t, puede_revisar: !!t.puede_revisar, habilidades: lista(t.habilidades) }))
    });
  } catch (error) {
    console.error('Error en GET /api/organizacion/equipo:', error);
    res.status(500).json({ error: 'No se pudo cargar el equipo' });
  }
});

// ---------- Crear emergencias y el filtro de revisión ----------
// El Jefe crea la emergencia y elige al encargado. La emergencia queda "en revisión"
// hasta que ese encargado la revisa y la publica (o la devuelve con un comentario).

// Solo deja pasar a quien puede crear emergencias (el Jefe)
function puedePublicar(req, res, next) {
  if (req.session.usuario.permisos && req.session.usuario.permisos.publicar) return next();
  registrarEvento('acceso_denegado', req.session.usuario, { ruta: req.originalUrl }, req.ip);
  res.status(403).json({ error: 'Solo el Jefe de la organización puede crear emergencias' });
}

// Avisa al encargado que tiene una emergencia por revisar
async function avisarRevision(idEncargado, idEmergencia, titulo, nombreJefe) {
  await notificarTrabajador(idEncargado, 'Emergencia por revisar',
    `${nombreJefe} te asignó la emergencia "${titulo}". Revísala para publicarla.`, 'PanelOrganizacion.html');
}

// Revisa si la organización ya fue verificada
async function organizacionVerificada(idOrganizacion) {
  const [[org]] = await pool.query('SELECT estado_verificado FROM organizacion WHERE id_organizacion = ?', [idOrganizacion]);
  return org && org.estado_verificado === 'verificado';
}

// "2026-12-10T08:00" (lo que entrega el navegador) → "2026-12-10 08:00:00" (lo que guarda MySQL)
const aFechaMySQL = (valor) => String(valor).replace('T', ' ').slice(0, 16) + ':00';
// Revisa que la fecha tenga el formato correcto
const fechaValida = (valor) => /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(String(valor || '')) && !isNaN(new Date(String(valor).replace(' ', 'T')));
// Función para que el Jefe cree una emergencia (borrador o enviada a revisión)
router.post(
  '/organizacion/emergencias',
  puedePublicar,
  body('estado').isIn(['revision', 'borrador']),
  body('titulo').trim().isLength({ min: 5, max: 100 }),
  body('id_clasificacion_emergencia').isInt({ min: 1 }).toInt(),
  body('gravedad').isIn(['critica', 'alta', 'media', 'baja']),
  body('id_comuna').isInt({ min: 1 }).toInt(),
  body('punto_encuentro').trim().isLength({ min: 3, max: 200 }),
  body('descripcion').trim().isLength({ min: 10, max: 500 }),
  body('fecha_inicio').custom(fechaValida),
  body('fecha_termino').custom(fechaValida).bail()
    .custom((valor, { req }) => aFechaMySQL(valor) > aFechaMySQL(req.body.fecha_inicio)).withMessage('termino_antes').bail()
    .custom((valor) => aFechaMySQL(valor) > ahoraChile()).withMessage('termino_pasado'),
  body('id_encargado').isInt({ min: 1 }).toInt(),
  body('tareas').isArray({ max: 20 }),
  body('tareas.*.titulo').trim().isLength({ min: 3, max: 100 }),
  body('tareas.*.descripcion').trim().isLength({ min: 3, max: 500 }),
  body('tareas.*.cupos').isInt({ min: 1, max: 500 }).toInt(),
  body('tareas.*.horario_inicio').custom(fechaValida),
  body('tareas.*.horario_termino').custom(fechaValida).custom((valor, { req, path }) => {
    const indice = Number(path.match(/\d+/)[0]);
    return aFechaMySQL(valor) > aFechaMySQL(req.body.tareas[indice].horario_inicio);
  }),
  // Cada tarea tiene que estar dentro de las fechas de la emergencia
  body('tareas.*.horario_inicio').custom((valor, { req }) =>
    !fechaValida(req.body.fecha_inicio) || aFechaMySQL(valor) >= aFechaMySQL(req.body.fecha_inicio)).withMessage('tarea_fuera'),
  body('tareas.*.horario_termino').custom((valor, { req }) =>
    !fechaValida(req.body.fecha_termino) || aFechaMySQL(valor) <= aFechaMySQL(req.body.fecha_termino)).withMessage('tarea_fuera'),
  body('tareas.*.id_habilidad').isInt({ min: 1 }).toInt(),
  body('tareas.*.requisito_obligatorio').isBoolean().toBoolean(),
  body('tareas.*.instrucciones').trim().isLength({ min: 3, max: 500 }),
  // Preguntas extra (opcionales): se guardan en MongoDB, colección "formularios"
  body('preguntas').optional().isArray({ max: 10 }),
  body('preguntas.*.texto').isString().trim().isLength({ min: 3, max: 150 }).withMessage('pregunta_texto'),
  body('preguntas.*.tipo').isIn(['si_no', 'texto', 'opcion']),
  body('preguntas.*.opciones').optional({ values: 'falsy' }).isString().isLength({ max: 200 }),
  body('preguntas.*.obligatoria').optional().isBoolean().toBoolean(),
  async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
      const MENSAJES = {
        titulo: 'El título debe tener entre 5 y 100 caracteres',
        id_clasificacion_emergencia: 'Elige el tipo de emergencia',
        gravedad: 'Elige el nivel de gravedad',
        id_comuna: 'Elige la comuna',
        punto_encuentro: 'Escribe el punto de encuentro',
        descripcion: 'La descripción debe tener entre 10 y 500 caracteres',
        fecha_inicio: 'Revisa la fecha de inicio',
        fecha_termino: 'La fecha de término debe ser posterior al inicio',
        id_encargado: 'Elige el Administrador encargado'
      };
      const primero = errores.array()[0];
      const campo = primero.path;
      const ESPECIALES = {
        termino_pasado: 'La fecha de término ya pasó: elige una fecha futura',
        termino_antes: 'La fecha de término debe ser posterior al inicio',
        pregunta_texto: 'Cada pregunta extra debe tener entre 3 y 150 caracteres',
        tarea_fuera: `La tarea ${Number((campo.match(/\d+/) || [0])[0]) + 1} debe estar dentro de las fechas de la emergencia`
      };
      const mensaje = ESPECIALES[primero.msg] || MENSAJES[campo] || (campo.startsWith('tareas')
        ? `Revisa la tarea ${Number((campo.match(/\d+/) || [0])[0]) + 1}: todos sus campos son obligatorios y el término debe ser después del inicio`
        : 'Revisa los datos del formulario');
      return res.status(400).json({ error: mensaje, campo });
    }

    const datos = req.body;
    const { id_organizacion: idOrganizacion } = req.session.usuario;

    if (datos.estado === 'revision') {
      if (!datos.tareas.length) return res.status(400).json({ error: 'Para enviarla a revisión, agrega al menos una tarea' });
      if (!(await organizacionVerificada(idOrganizacion))) {
        return res.status(403).json({ error: 'Tu organización aún no está verificada. Puedes guardarla como borrador.' });
      }
    }

    let conexion;
    try {
      conexion = await pool.getConnection();

      // El encargado tiene que ser un Administrador de ESTA organización (ni el Jefe ni un Trabajador)
      const [[encargado]] = await conexion.query(
        `SELECT t.id_trabajador_organizacion, c.nombre AS cargo
           FROM trabajador_organizacion t JOIN tipo_cargo c ON c.id_tipo_cargo = t.id_tipo_cargo
          WHERE t.id_trabajador_organizacion = ? AND t.id_organizacion = ? AND t.activo = TRUE`,
        [datos.id_encargado, idOrganizacion]
      );
      if (!encargado) return res.status(400).json({ error: 'El encargado no pertenece a tu organización' });
      if (encargado.cargo !== 'Administrador') return res.status(400).json({ error: 'El encargado debe ser un Administrador del equipo' });

      await conexion.beginTransaction();
      const [emergencia] = await conexion.query(
        `INSERT INTO emergencia (id_organizacion, id_encargado, id_creador, titulo, id_clasificacion_emergencia, gravedad, id_comuna,
           punto_encuentro, fecha_inicio, fecha_termino, descripcion, estado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [idOrganizacion, datos.id_encargado, req.session.usuario.id_trabajador_organizacion, datos.titulo, datos.id_clasificacion_emergencia, datos.gravedad, datos.id_comuna,
          datos.punto_encuentro, aFechaMySQL(datos.fecha_inicio), aFechaMySQL(datos.fecha_termino), datos.descripcion, datos.estado]
      );

      for (const tarea of datos.tareas) {
        await conexion.query(
          `INSERT INTO tarea (id_emergencia, titulo, descripcion, cupos_requeridos, horario_inicio, horario_termino,
             id_habilidad, requisito_obligatorio, instrucciones)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [emergencia.insertId, tarea.titulo, tarea.descripcion, tarea.cupos, aFechaMySQL(tarea.horario_inicio),
            aFechaMySQL(tarea.horario_termino), tarea.id_habilidad, tarea.requisito_obligatorio, tarea.instrucciones]
        );
      }
      await conexion.commit();

      // Guarda el formulario de preguntas extra en MongoDB y lo une con la emergencia (id_formulario)
      const preguntas = (datos.preguntas || []).map((pregunta, i) => {
        const opciones = pregunta.tipo === 'opcion'
          ? String(pregunta.opciones || '').split(',').map((o) => o.trim()).filter(Boolean).slice(0, 10)
          : undefined;
        return {
          clave: 'pregunta_' + (i + 1),
          texto: pregunta.texto,
          tipo: pregunta.tipo === 'opcion' && opciones.length < 2 ? 'texto' : pregunta.tipo,
          ...(opciones && opciones.length >= 2 ? { opciones } : {}),
          obligatoria: !!pregunta.obligatoria
        };
      });
      if (preguntas.length) {
        await leerMongo(async () => {
          const resultado = await (await formularios()).insertOne({ id_emergencia: emergencia.insertId, preguntas, fecha_creacion: new Date() });
          await pool.query('UPDATE emergencia SET id_formulario = ? WHERE id_emergencia = ?', [resultado.insertedId.toString(), emergencia.insertId]);
        }, null);
      }

      await registrarEvento('emergencia_' + datos.estado, req.session.usuario,
        { id_emergencia: emergencia.insertId, gravedad: datos.gravedad }, req.ip);

      if (datos.estado === 'revision') {
        await avisarRevision(datos.id_encargado, emergencia.insertId, datos.titulo, req.session.usuario.nombre);
      }

      res.status(201).json({
        id: emergencia.insertId,
        estado: datos.estado,
        mensaje: datos.estado === 'revision'
          ? 'Emergencia enviada a revisión. Se publicará cuando el encargado la apruebe.'
          : 'Emergencia guardada como borrador.'
      });
    } catch (error) {
      if (conexion) await conexion.rollback().catch(() => {});
      if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'La comuna, el tipo o alguna habilidad no existe' });
      console.error('Error en POST /api/organizacion/emergencias:', error);
      res.status(500).json({ error: 'No se pudo guardar la emergencia' });
    } finally {
      if (conexion) conexion.release();
    }
  }
);

// Función para que el Jefe envíe un borrador a revisión
router.post('/organizacion/emergencias/:id/enviar-revision', puedePublicar, param('id').isInt({ min: 1 }).toInt(), async (req, res) => {
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Emergencia inválida' });
  const idOrganizacion = req.session.usuario.id_organizacion;
  try {
    if (!(await organizacionVerificada(idOrganizacion))) {
      return res.status(403).json({ error: 'Tu organización aún no está verificada' });
    }
    const [[emergencia]] = await pool.query(
      `SELECT e.titulo, e.id_encargado, e.fecha_termino > NOW() AS vigente,
              (SELECT COUNT(*) FROM tarea t WHERE t.id_emergencia = e.id_emergencia) AS tareas
         FROM emergencia e WHERE e.id_emergencia = ? AND e.id_organizacion = ? AND e.estado = 'borrador'`,
      [req.params.id, idOrganizacion]
    );
    if (!emergencia) return res.status(404).json({ error: 'Borrador no encontrado' });
    if (!emergencia.tareas) return res.status(400).json({ error: 'El borrador no tiene tareas' });
    if (!emergencia.vigente) return res.status(400).json({ error: 'La fecha de término ya pasó' });

    await pool.query(
      "UPDATE emergencia SET estado = 'revision', observacion_revision = NULL WHERE id_emergencia = ? AND id_organizacion = ?",
      [req.params.id, idOrganizacion]
    );
    await registrarEvento('emergencia_revision', req.session.usuario, { id_emergencia: req.params.id }, req.ip);
    await avisarRevision(emergencia.id_encargado, req.params.id, emergencia.titulo, req.session.usuario.nombre);
    res.json({ ok: true, mensaje: 'Emergencia enviada a revisión.' });
  } catch (error) {
    console.error('Error en POST /api/organizacion/emergencias/:id/enviar-revision:', error);
    res.status(500).json({ error: 'No se pudo enviar a revisión' });
  }
});

// Busca una emergencia en revisión que le toca revisar a este trabajador
async function emergenciaPorRevisar(idEmergencia, usuario) {
  const [[emergencia]] = await pool.query(
    `SELECT e.titulo, e.gravedad, e.id_creador, e.fecha_termino > NOW() AS vigente
       FROM emergencia e
      WHERE e.id_emergencia = ? AND e.id_organizacion = ? AND e.estado = 'revision' AND e.id_encargado = ?`,
    [idEmergencia, usuario.id_organizacion, usuario.id_trabajador_organizacion]
  );
  return emergencia;
}

// Función para que el encargado apruebe la emergencia: queda publicada
router.post('/organizacion/emergencias/:id/aprobar', param('id').isInt({ min: 1 }).toInt(), async (req, res) => {
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Emergencia inválida' });
  const usuario = req.session.usuario;
  try {
    const emergencia = await emergenciaPorRevisar(req.params.id, usuario);
    if (!emergencia) return res.status(404).json({ error: 'No tienes esta emergencia por revisar' });
    if (!emergencia.vigente) return res.status(400).json({ error: 'La fecha de término ya pasó: devuélvela para corregirla' });
    if (!(await organizacionVerificada(usuario.id_organizacion))) {
      return res.status(403).json({ error: 'Tu organización aún no está verificada' });
    }

    const [cambio] = await pool.query(
      "UPDATE emergencia SET estado = 'activa', observacion_revision = NULL, fecha_publicacion = NOW() WHERE id_emergencia = ? AND estado = 'revision'",
      [req.params.id]
    );
    if (!cambio.affectedRows) return res.status(409).json({ error: 'Esta emergencia ya fue revisada' });
    await registrarEvento('emergencia_publicada', usuario, { id_emergencia: req.params.id, gravedad: emergencia.gravedad }, req.ip);
    await notificarTrabajador(emergencia.id_creador, 'Emergencia publicada',
      `${usuario.nombre} revisó y publicó "${emergencia.titulo}".`, `GestionEmergencia.html?id=${req.params.id}`);

    // Si es crítica: correo a todos los voluntarios (sin hacer esperar la respuesta)
    if (emergencia.gravedad === 'critica') {
      avisarEmergenciaCritica(req.params.id).catch((error) => console.error('Aviso de emergencia crítica:', error.message));
    }
    res.json({ ok: true, mensaje: 'Emergencia publicada. Los voluntarios ya pueden verla.' });
  } catch (error) {
    console.error('Error en POST /api/organizacion/emergencias/:id/aprobar:', error);
    res.status(500).json({ error: 'No se pudo publicar la emergencia' });
  }
});

// Función para que el encargado devuelva la emergencia al Jefe con un comentario
router.post(
  '/organizacion/emergencias/:id/devolver',
  param('id').isInt({ min: 1 }).toInt(),
  body('comentario').isString().trim().isLength({ min: 5, max: 300 }),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Escribe qué hay que corregir (entre 5 y 300 caracteres)' });
    const usuario = req.session.usuario;
    try {
      const emergencia = await emergenciaPorRevisar(req.params.id, usuario);
      if (!emergencia) return res.status(404).json({ error: 'No tienes esta emergencia por revisar' });

      const [cambio] = await pool.query(
        "UPDATE emergencia SET estado = 'borrador', observacion_revision = ? WHERE id_emergencia = ? AND estado = 'revision'",
        [req.body.comentario, req.params.id]
      );
      if (!cambio.affectedRows) return res.status(409).json({ error: 'Esta emergencia ya fue revisada' });
      await registrarEvento('emergencia_devuelta', usuario, { id_emergencia: req.params.id }, req.ip);
      await notificarTrabajador(emergencia.id_creador, 'Emergencia devuelta',
        `${usuario.nombre} devolvió "${emergencia.titulo}": ${req.body.comentario}`, 'PanelOrganizacion.html');
      res.json({ ok: true, mensaje: 'Emergencia devuelta al Jefe con tu comentario.' });
    } catch (error) {
      console.error('Error en POST /api/organizacion/emergencias/:id/devolver:', error);
      res.status(500).json({ error: 'No se pudo devolver la emergencia' });
    }
  }
);

// Función para que el Jefe o el encargado cierren la convocatoria (ya no recibe postulaciones)
router.post('/organizacion/emergencias/:id/cerrar', param('id').isInt({ min: 1 }).toInt(), async (req, res) => {
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Emergencia inválida' });
  const usuario = req.session.usuario;
  let conexion;
  try {
    const [[emergencia]] = await pool.query(
      'SELECT titulo, estado, id_encargado FROM emergencia WHERE id_emergencia = ? AND id_organizacion = ?',
      [req.params.id, usuario.id_organizacion]
    );
    if (!emergencia) return res.status(404).json({ error: 'Emergencia no encontrada' });
    const esEncargado = emergencia.id_encargado === usuario.id_trabajador_organizacion;
    if (!esEncargado && !(usuario.permisos && usuario.permisos.publicar)) {
      return res.status(403).json({ error: 'Solo el Jefe o el encargado pueden cerrar la convocatoria' });
    }
    if (emergencia.estado !== 'activa') return res.status(409).json({ error: 'La emergencia no está activa' });

    conexion = await pool.getConnection();
    await conexion.beginTransaction();
    const [pendientes] = await conexion.query(
      `SELECT p.id_postulacion, p.id_voluntario, t.titulo AS tarea FROM postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
        WHERE t.id_emergencia = ? AND p.estado = 'pendiente' FOR UPDATE`,
      [req.params.id]
    );
    await conexion.query(
      `UPDATE postulacion p JOIN tarea t ON t.id_tarea = p.id_tarea
          SET p.estado = 'rechazada', p.motivo_rechazo = 'La convocatoria fue cerrada', p.revisada_por = ?
        WHERE t.id_emergencia = ? AND p.estado = 'pendiente'`,
      [usuario.id_trabajador_organizacion, req.params.id]
    );
    await conexion.query("UPDATE emergencia SET estado = 'cerrada' WHERE id_emergencia = ? AND estado = 'activa'", [req.params.id]);
    await conexion.commit();

    registrarEvento('emergencia_cerrada', usuario, { id_emergencia: req.params.id, pendientes: pendientes.length }, req.ip);
    for (const p of pendientes) {
      await notificarVoluntario(p.id_voluntario, 'Convocatoria cerrada',
        `"${emergencia.titulo}" se cerró antes de revisar tu postulación a "${p.tarea}".`);
    }
    res.json({ ok: true, mensaje: `Convocatoria cerrada. ${pendientes.length} postulaciones pendientes fueron avisadas.` });
  } catch (error) {
    if (conexion) await conexion.rollback().catch(() => {});
    console.error('Error en POST /api/organizacion/emergencias/:id/cerrar:', error);
    res.status(500).json({ error: 'No se pudo cerrar la convocatoria' });
  } finally {
    if (conexion) conexion.release();
  }
});

module.exports = router;
