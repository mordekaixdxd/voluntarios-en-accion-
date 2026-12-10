// Notificaciones del usuario que inició sesión (la campana).
//   GET  /api/notificaciones          → las últimas 20 y cuántas no ha leído
//   POST /api/notificaciones/leidas   → marca todas como leídas
const express = require('express');
const { pool } = require('../db/mysql');
const { requiereSesion } = require('../middlewares/auth');

const router = express.Router();

// Lista de notificaciones del usuario
router.get('/notificaciones', requiereSesion, async (req, res) => {
  try {
    const [notificaciones] = await pool.query(
      `SELECT id_notificacion AS id, titulo, mensaje, enlace, leida, fecha
         FROM notificacion WHERE id_usuario = ?
        ORDER BY fecha DESC, id_notificacion DESC LIMIT 20`,
      [req.session.usuario.id]
    );
    const [[{ sin_leer }]] = await pool.query(
      'SELECT COUNT(*) AS sin_leer FROM notificacion WHERE id_usuario = ? AND leida = FALSE',
      [req.session.usuario.id]
    );
    res.json({ sin_leer, notificaciones: notificaciones.map((n) => ({ ...n, leida: !!n.leida })) });
  } catch (error) {
    console.error('Error en GET /api/notificaciones:', error);
    res.status(500).json({ error: 'No se pudieron cargar las notificaciones' });
  }
});

// Marca todas las notificaciones como leídas
router.post('/notificaciones/leidas', requiereSesion, async (req, res) => {
  try {
    await pool.query('UPDATE notificacion SET leida = TRUE WHERE id_usuario = ? AND leida = FALSE', [req.session.usuario.id]);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error en POST /api/notificaciones/leidas:', error);
    res.status(500).json({ error: 'No se pudieron marcar como leídas' });
  }
});

module.exports = router;
