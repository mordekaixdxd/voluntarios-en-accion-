// T04: registro de organización y registro de voluntario
//   POST /api/registro/organizacion
//   POST /api/registro/voluntario
const express = require('express');
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { registrarEvento } = require('../utils/auditoria');
const { nombrePersona, rutChileno, telefonoChileno, correo, contrasena, textoObligatorio } = require('../utils/validaciones');
const { notificar } = require('../utils/notificaciones');

const router = express.Router();

const TIPOS_ORGANIZACION = ['ONG', 'Fundación', 'Corporación', 'Asociación', 'Cooperativa', 'Municipalidad', 'Junta de vecinos', 'Organización'];
const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const LIMITACIONES = ['humo', 'altura', 'esfuerzo_fisico', 'de_pie_prolongado'];

// Reglas cortas (las reglas completas están en src/utils/validaciones.js)
const telefono = telefonoChileno;
const texto = (campo, max) => textoObligatorio(campo, 2, max);
const rut = rutChileno;
const cuenta = [correo('correo'), contrasena('contrasena')];

// Devuelve el primer error en un mensaje entendible
function revisar(req, res, mensajes) {
  const errores = validationResult(req);
  if (errores.isEmpty()) return true;
  const campo = errores.array()[0].path;
  res.status(400).json({ error: mensajes[campo] || 'Revisa los datos del formulario', campo });
  return false;
}

// Si el correo o el RUT ya existen, MySQL responde ER_DUP_ENTRY (por los UNIQUE)
function responderError(res, error, ruta) {
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'Ese correo o RUT ya está registrado' });
  }
  console.error(`Error en ${ruta}:`, error);
  res.status(500).json({ error: 'No se pudo completar el registro. Intenta nuevamente.' });
}

// Función para registrar una organización
router.post(
  '/registro/organizacion',
  ...cuenta,
  texto('nombre', 100),
  body('nombre_fantasia').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  texto('razon_social', 150),
  body('tipo').isIn(TIPOS_ORGANIZACION),
  rut('rut'),
  body('descripcion').optional({ values: 'falsy' }).isString().trim().isLength({ max: 2000 }),
  body('id_comuna').isInt({ min: 1 }).toInt(),
  texto('direccion', 200),
  telefono('telefono'),
  nombrePersona('jefe_nombres'),
  nombrePersona('jefe_apellido_paterno'),
  nombrePersona('jefe_apellido_materno', { opcional: true }),
  rut('jefe_rut'),
  async (req, res) => {
    const datosCorrectos = revisar(req, res, {
      correo: 'El correo no es válido',
      contrasena: 'La contraseña debe tener entre 8 y 72 caracteres, con letras y números',
      nombre: 'Falta el nombre de la organización',
      razon_social: 'Falta la razón social',
      tipo: 'Elige el tipo de organización',
      rut: 'El RUT de la organización no es válido',
      nombre_fantasia: 'El nombre ficticio es muy largo',
      descripcion: 'La descripción es muy larga',
      id_comuna: 'Elige la comuna',
      direccion: 'Falta la dirección',
      telefono: 'El celular debe tener +56 y 9 números, sin letras (ej: +56912345678)',
      jefe_nombres: 'El nombre del Jefe solo puede tener letras',
      jefe_apellido_paterno: 'Escribe nombre y apellidos del Jefe, solo con letras',
      jefe_apellido_materno: 'El apellido materno del Jefe solo puede tener letras',
      jefe_rut: 'El RUT del representante no es válido'
    });
    if (!datosCorrectos) return;
    const datos = req.body;

    let conexion;
    try {
      conexion = await pool.getConnection();
      // Transacción: o se guarda todo (organización + cuenta + Jefe) o no se guarda nada
      await conexion.beginTransaction();

      const [organizacion] = await conexion.query(
        `INSERT INTO organizacion (rut, nombre, nombre_fantasia, descripcion, telefono, id_comuna, direccion, razon_social, tipo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [datos.rut, datos.nombre, datos.nombre_fantasia || null, datos.descripcion || null, datos.telefono, datos.id_comuna, datos.direccion, datos.razon_social, datos.tipo]
      );

      const contrasenaCifrada = await bcrypt.hash(datos.contrasena, 10);
      const [usuario] = await conexion.query(
        'INSERT INTO usuario (correo, hash_contra, rol) VALUES (?, ?, ?)',
        [datos.correo, contrasenaCifrada, 'organizacion']
      );

      // Quien registra la organización queda como Jefe
      await conexion.query(
        `INSERT INTO trabajador_organizacion
           (id_usuario, id_organizacion, id_tipo_cargo, rut, nombres, apellido_paterno, apellido_materno, telefono)
         VALUES (?, ?, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), ?, ?, ?, ?, ?)`,
        [usuario.insertId, organizacion.insertId, datos.jefe_rut, datos.jefe_nombres, datos.jefe_apellido_paterno, datos.jefe_apellido_materno || '', datos.telefono]
      );

      await conexion.commit();
      await registrarEvento('registro_organizacion', { id: usuario.insertId, rol: 'organizacion' }, { id_organizacion: organizacion.insertId }, req.ip);
      // Aviso al administrador de la página: hay una organización por verificar
      const [administradores] = await pool.query("SELECT id_usuario FROM usuario WHERE rol = 'admin' AND activo = TRUE");
      for (const admin of administradores) {
        await notificar(admin.id_usuario, 'Organización por verificar',
          `${datos.nombre} se registró y espera tu aprobación.`, 'AdminOrganizaciones.html');
      }
      res.status(201).json({ ok: true, mensaje: 'Organización registrada. Podrás iniciar sesión cuando el administrador la apruebe.' });
    } catch (error) {
      if (conexion) await conexion.rollback().catch(() => {});
      responderError(res, error, 'POST /api/registro/organizacion');
    } finally {
      if (conexion) conexion.release();
    }
  }
);

// Función para registrar un voluntario
router.post(
  '/registro/voluntario',
  ...cuenta,
  nombrePersona('nombres'),
  nombrePersona('apellido_paterno'),
  nombrePersona('apellido_materno', { opcional: true }),
  rut('rut'),
  body('fecha_nacimiento').isISO8601({ strict: true }).custom((valor) => {
    const nacimiento = new Date(valor);
    const hace18 = new Date();
    hace18.setFullYear(hace18.getFullYear() - 18);
    return nacimiento <= hace18 && nacimiento.getFullYear() > new Date().getFullYear() - 100; // entre 18 y 100 años
  }),
  telefono('telefono'),
  body('id_comuna').isInt({ min: 1 }).toInt(),
  body('dias_disponibles').isArray({ min: 1 }),
  body('dias_disponibles.*').isIn(DIAS),
  body('puede_trasladarse').isBoolean().toBoolean(),
  body('habilidades').isArray({ max: 19 }),
  body('habilidades.*').isInt({ min: 1 }).toInt(),
  body('alergias').optional({ values: 'falsy' }).trim().isLength({ max: 255 }),
  body('limitaciones').optional().isArray(),
  body('limitaciones.*').isIn(LIMITACIONES),
  body('contacto_emergencia').isString().trim().isLength({ min: 2, max: 100 }).bail()
    .matches(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ()-]+$/),
  telefono('telefono_emergencia'),
  async (req, res) => {
    const datosCorrectos = revisar(req, res, {
      correo: 'El correo no es válido',
      contrasena: 'La contraseña debe tener entre 8 y 72 caracteres, con letras y números',
      nombres: 'Tu nombre solo puede tener letras',
      apellido_paterno: 'Escribe tu nombre y tus apellidos, solo con letras',
      apellido_materno: 'El apellido materno solo puede tener letras',
      rut: 'El RUT no es válido',
      fecha_nacimiento: 'Debes tener entre 18 y 100 años',
      telefono: 'El celular debe tener +56 y 9 números, sin letras (ej: +56912345678)',
      id_comuna: 'Elige tu comuna',
      dias_disponibles: 'Elige al menos un día disponible',
      contacto_emergencia: 'El nombre del contacto de emergencia solo puede tener letras',
      telefono_emergencia: 'El celular del contacto debe tener +56 y 9 números, sin letras',
      habilidades: 'Revisa las habilidades elegidas',
      alergias: 'Las alergias pueden tener máximo 255 caracteres'
    });
    if (!datosCorrectos) return;
    const datos = req.body;
    const habilidades = [...new Set(datos.habilidades)];
    const limitaciones = [...new Set(datos.limitaciones || [])];

    let conexion;
    try {
      conexion = await pool.getConnection();
      await conexion.beginTransaction();

      const contrasenaCifrada = await bcrypt.hash(datos.contrasena, 10);
      const [usuario] = await conexion.query(
        'INSERT INTO usuario (correo, hash_contra, rol) VALUES (?, ?, ?)',
        [datos.correo, contrasenaCifrada, 'voluntario']
      );

      const [voluntario] = await conexion.query(
        `INSERT INTO voluntariado (id_usuario, rut, nombres, apellido_paterno, apellido_materno, fecha_nacimiento,
           telefono, id_comuna, dias_disponibles, puede_trasladarse, contacto_emergencia, telefono_emergencia)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [usuario.insertId, datos.rut, datos.nombres, datos.apellido_paterno, datos.apellido_materno || '', datos.fecha_nacimiento,
          datos.telefono, datos.id_comuna, datos.dias_disponibles.join(','), datos.puede_trasladarse, datos.contacto_emergencia, datos.telefono_emergencia]
      );

      if (habilidades.length) {
        await conexion.query(
          'INSERT INTO voluntario_habilidad (id_voluntario, id_habilidad) VALUES ?',
          [habilidades.map((idHabilidad) => [voluntario.insertId, idHabilidad])]
        );
      }

      // La ficha médica es opcional: solo se guarda si escribió algo
      if (datos.alergias || limitaciones.length) {
        await conexion.query(
          'INSERT INTO ficha_medica (id_voluntario, alergias, limitaciones) VALUES (?, ?, ?)',
          [voluntario.insertId, datos.alergias || null, limitaciones.length ? limitaciones.join(',') : null]
        );
      }

      await conexion.commit();
      await registrarEvento('registro_voluntario', { id: usuario.insertId, rol: 'voluntario' }, {}, req.ip);
      res.status(201).json({ ok: true, mensaje: 'Cuenta creada. Ya puedes iniciar sesión.' });
    } catch (error) {
      if (conexion) await conexion.rollback().catch(() => {});
      if (error.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ error: 'La comuna o alguna habilidad no existe' });
      }
      responderError(res, error, 'POST /api/registro/voluntario');
    } finally {
      if (conexion) conexion.release();
    }
  }
);

module.exports = router;
