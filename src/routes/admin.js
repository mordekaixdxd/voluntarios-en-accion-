// T04: verificación de organizaciones por el administrador
//   GET  /api/admin/organizaciones?estado=pendiente
//   POST /api/admin/organizaciones/:id/verificar   { estado: 'verificado' | 'rechazado' }
const express = require('express');
const { param, query, body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');
const { enviarCorreo, escapar } = require('../utils/correo');

const router = express.Router();
router.use('/admin', requiereSesion, requiereRol('admin'));

// Lista de organizaciones para el administrador
router.get(
  '/admin/organizaciones',
  query('estado').optional().isIn(['pendiente', 'verificado', 'rechazado']),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Estado inválido' });
    try {
      const [filas] = await pool.query(
        `SELECT o.id_organizacion AS id, o.nombre, o.nombre_fantasia, o.razon_social, o.rut, o.tipo, o.telefono, o.direccion,
                o.descripcion, o.estado_verificado, o.fecha_verificacion, co.nombre AS comuna,
                CONCAT(t.nombres, ' ', t.apellido_paterno) AS jefe, t.rut AS rut_jefe, u.correo, u.fecha_creacion
           FROM organizacion o
           JOIN comuna co ON co.id_comuna = o.id_comuna
           LEFT JOIN trabajador_organizacion t ON t.id_organizacion = o.id_organizacion
                AND t.id_tipo_cargo = (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe')
           LEFT JOIN usuario u ON u.id_usuario = t.id_usuario
          WHERE (? IS NULL OR o.estado_verificado = ?)
          ORDER BY FIELD(o.estado_verificado, 'pendiente', 'rechazado', 'verificado'), u.fecha_creacion DESC`,
        [req.query.estado || null, req.query.estado || null]
      );
      res.json(filas);
    } catch (error) {
      console.error('Error en GET /api/admin/organizaciones:', error);
      res.status(500).json({ error: 'No se pudieron cargar las organizaciones' });
    }
  }
);

// El administrador aprueba o rechaza una organización
router.post(
  '/admin/organizaciones/:id/verificar',
  param('id').isInt({ min: 1 }).toInt(),
  body('estado').isIn(['verificado', 'rechazado']),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Datos inválidos' });
    try {
      const [resultado] = await pool.query(
        'UPDATE organizacion SET estado_verificado = ?, fecha_verificacion = NOW() WHERE id_organizacion = ?',
        [req.body.estado, req.params.id]
      );
      if (!resultado.affectedRows) return res.status(404).json({ error: 'Organización no encontrada' });
      await registrarEvento('verificacion_organizacion', req.session.usuario,
        { id_organizacion: req.params.id, estado: req.body.estado }, req.ip);

      // Correo al Jefe de la organización con el resultado
      const [[jefe]] = await pool.query(
        `SELECT u.correo, t.nombres, o.nombre AS organizacion
           FROM trabajador_organizacion t
           JOIN usuario u      ON u.id_usuario = t.id_usuario
           JOIN tipo_cargo c   ON c.id_tipo_cargo = t.id_tipo_cargo AND c.nombre = 'Jefe'
           JOIN organizacion o ON o.id_organizacion = t.id_organizacion
          WHERE t.id_organizacion = ? LIMIT 1`,
        [req.params.id]
      );
      if (jefe) {
        const aprobada = req.body.estado === 'verificado';
        enviarCorreo({
          para: jefe.correo,
          asunto: aprobada ? 'Tu organización fue aprobada' : 'Tu organización no fue aprobada',
          titulo: aprobada ? 'Organización aprobada' : 'Organización no aprobada',
          parrafos: [
            `Hola ${escapar(jefe.nombres)},`,
            aprobada
              ? `${escapar(jefe.organizacion)} fue verificada. Ya puedes iniciar sesión, crear tu equipo y publicar emergencias.`
              : `${escapar(jefe.organizacion)} no pudo ser verificada. Revisa tus datos y comunícate con Voluntarios en Acción.`
          ],
          boton: aprobada ? { texto: 'Iniciar sesión', url: (process.env.URL_PAGINA || 'http://localhost:3000') + '/InicioSesion.html' } : undefined
        }).catch((error) => console.error('Correo de verificación:', error.message));
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Error en POST /api/admin/organizaciones/:id/verificar:', error);
      res.status(500).json({ error: 'No se pudo actualizar la organización' });
    }
  }
);

module.exports = router;
