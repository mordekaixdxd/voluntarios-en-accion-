// GET /api/catalogos → listas fijas que usan los formularios y filtros:
// comunas de la RM, habilidades, tipos de emergencia y cargos.
// Es pública: la necesitan también las páginas de registro.
const express = require('express');
const { pool } = require('../db/mysql');

const router = express.Router();

// Entrega comunas, habilidades y tipos de emergencia
router.get('/catalogos', async (req, res) => {
  try {
    const [comunas] = await pool.query('SELECT id_comuna AS id, nombre FROM comuna ORDER BY nombre');
    const [habilidades] = await pool.query(
      `SELECT id_habilidad AS id, nombre, descripcion, categoria, requiere_certificacion
         FROM habilidad WHERE activa = TRUE ORDER BY categoria, nombre`
    );
    const [clasificaciones] = await pool.query(
      'SELECT id_clasificacion_emergencia AS id, nombre, icono FROM clasificacion_emergencia ORDER BY id_clasificacion_emergencia'
    );
    const [cargos] = await pool.query('SELECT id_tipo_cargo AS id, nombre FROM tipo_cargo ORDER BY id_tipo_cargo');
    res.json({ comunas, habilidades, clasificaciones, cargos });
  } catch (error) {
    console.error('Error en /api/catalogos:', error);
    res.status(500).json({ error: 'No se pudieron cargar los catálogos' });
  }
});

module.exports = router;
