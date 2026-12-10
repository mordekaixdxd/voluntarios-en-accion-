// Equipo de la organización: el Jefe crea las cuentas de su equipo.
//   POST /api/organizacion/equipo   → crea un Administrador o Trabajador con sus habilidades
// La persona queda integrada de inmediato (no hay invitación que aceptar o rechazar).
const express = require('express');
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');
const { pool } = require('../db/mysql');
const { requiereSesion, requiereRol } = require('../middlewares/auth');
const { registrarEvento } = require('../utils/auditoria');
const { notificar } = require('../utils/notificaciones');
const { normalizarRut, rutValido } = require('../utils/rut');

const router = express.Router();

// El Jefe solo puede crear estos cargos (no otro Jefe)
const CARGOS_PERMITIDOS = ['Administrador', 'Trabajador'];

// Solo deja pasar a quien administra el equipo (el Jefe)
function puedeAdministrarEquipo(req, res, next) {
  const permisos = req.session.usuario.permisos;
  if (permisos && permisos.equipo) return next();
  return res.status(403).json({ error: 'Solo el Jefe puede agregar personas al equipo' });
}

// Función para que el Jefe cree la cuenta de un integrante del equipo
router.post(
  '/organizacion/equipo',
  requiereSesion, requiereRol('organizacion'), puedeAdministrarEquipo,
  body('nombres').isString().trim().isLength({ min: 2, max: 100 }),
  body('apellido_paterno').isString().trim().isLength({ min: 2, max: 100 }),
  body('apellido_materno').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  body('rut').customSanitizer(normalizarRut).custom(rutValido),
  body('telefono').customSanitizer((v) => String(v || '').replace(/[^0-9+]/g, '')).matches(/^\+?[0-9]{8,12}$/),
  body('correo').isString().trim().toLowerCase().isEmail().isLength({ max: 200 }),
  body('contrasena').isString().isLength({ min: 8, max: 72 }),
  body('cargo').isIn(CARGOS_PERMITIDOS),
  body('habilidades').optional().isArray({ max: 19 }),
  body('habilidades.*').isInt({ min: 1 }).toInt(),
  async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
      const MENSAJES = {
        nombres: 'Escribe el nombre',
        apellido_paterno: 'Escribe el apellido paterno',
        rut: 'El RUT no es válido',
        telefono: 'El celular no es válido (ej: +56912345678)',
        correo: 'El correo no es válido',
        contrasena: 'La contraseña inicial debe tener al menos 8 caracteres',
        cargo: 'Elige el cargo: Administrador o Trabajador'
      };
      const campo = errores.array()[0].path;
      return res.status(400).json({ error: MENSAJES[campo] || 'Revisa las habilidades elegidas', campo });
    }

    const datos = req.body;
    const jefe = req.session.usuario;
    let conexion;
    try {
      conexion = await pool.getConnection();
      await conexion.beginTransaction();

      const contrasenaCifrada = await bcrypt.hash(datos.contrasena, 10);
      const [usuario] = await conexion.query(
        "INSERT INTO usuario (correo, hash_contra, rol) VALUES (?, ?, 'organizacion')",
        [datos.correo, contrasenaCifrada]
      );
      const [trabajador] = await conexion.query(
        `INSERT INTO trabajador_organizacion
           (id_usuario, id_organizacion, id_tipo_cargo, rut, nombres, apellido_paterno, apellido_materno, telefono)
         VALUES (?, ?, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = ?), ?, ?, ?, ?, ?)`,
        [usuario.insertId, jefe.id_organizacion, datos.cargo, datos.rut, datos.nombres, datos.apellido_paterno,
          datos.apellido_materno || '', datos.telefono]
      );

      const habilidades = [...new Set(datos.habilidades || [])];
      if (habilidades.length) {
        await conexion.query(
          'INSERT INTO trabajador_habilidad (id_trabajador_organizacion, id_habilidad) VALUES ?',
          [habilidades.map((idHabilidad) => [trabajador.insertId, idHabilidad])]
        );
      }
      await conexion.commit();

      await registrarEvento('equipo_integrante_creado', jefe, { id_trabajador: trabajador.insertId, cargo: datos.cargo }, req.ip);
      await notificar(usuario.insertId, 'Bienvenido al equipo',
        `${jefe.nombre} te integró a ${jefe.organizacion} como ${datos.cargo}. Cambia tu contraseña inicial cuando puedas.`,
        'PanelOrganizacion.html');
      res.status(201).json({ ok: true, mensaje: `${datos.nombres} quedó integrado como ${datos.cargo}. Ya puede iniciar sesión con su correo.` });
    } catch (error) {
      if (conexion) await conexion.rollback().catch(() => {});
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ese correo o RUT ya está registrado' });
      if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'Alguna habilidad elegida no existe' });
      console.error('Error en POST /api/organizacion/equipo:', error);
      res.status(500).json({ error: 'No se pudo crear la cuenta' });
    } finally {
      if (conexion) conexion.release();
    }
  }
);

module.exports = router;
