// T04: verificación de organizaciones por el administrador
//   GET  /api/admin/organizaciones?estado=pendiente
//   POST /api/admin/organizaciones/:id/verificar   { estado: 'verificado' | 'rechazado' }
const express = require('express');
const { param, query, body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');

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
      res.json({ ok: true });
    } catch (error) {
      console.error('Error en POST /api/admin/organizaciones/:id/verificar:', error);
      res.status(500).json({ error: 'No se pudo actualizar la organización' });
    }
  }
);

module.exports = router;
