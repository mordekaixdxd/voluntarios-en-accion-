// GET /api/estado → dice si MySQL y MongoDB están conectados.
// Sirve para comprobar la instalación desde el navegador.
const express = require('express');
const { probarMySQL } = require('../db/mysql');
const { probarMongo } = require('../db/mongo');

const router = express.Router();

router.get('/estado', async (req, res) => {
  const estado = { mysql: 'sin probar', mongodb: 'sin probar' };
  try {
    estado.mysql = (await probarMySQL()) ? 'conectado' : 'error';
  } catch (error) {
    estado.mysql = 'error: ' + error.message;
  }
  try {
    estado.mongodb = (await probarMongo()) ? 'conectado' : 'error';
  } catch (error) {
    estado.mongodb = 'error: ' + error.message;
  }
  res.json(estado);
});

module.exports = router;
