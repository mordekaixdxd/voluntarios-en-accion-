// GET /api/estado → dice si MySQL y MongoDB están conectados.
// Sirve para comprobar la instalación desde el navegador.
const express = require('express');
const { probarMySQL } = require('../db/mysql');
const { probarMongo } = require('../db/mongo');

const router = express.Router();

// Revisa si las bases de datos están conectadas
router.get('/estado', async (req, res) => {
  const estado = { mysql: 'sin probar', mongodb: 'sin probar' };
  try {
    estado.mysql = (await probarMySQL()) ? 'conectado' : 'error';
  } catch (error) {
    console.error('Estado MySQL:', error.message);
    estado.mysql = 'error';
  }
  try {
    estado.mongodb = (await probarMongo()) ? 'conectado' : 'error';
  } catch (error) {
    console.error('Estado MongoDB:', error.message);
    estado.mongodb = 'error';
  }
  res.json(estado);
});

module.exports = router;
