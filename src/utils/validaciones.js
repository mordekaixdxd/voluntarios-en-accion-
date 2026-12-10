// Reglas de validación que usan todas las rutas del servidor (con express-validator).
// Aunque la página ya revisa los datos, el servidor vuelve a revisarlos: alguien podría saltarse la página.
const { body } = require('express-validator');
const { normalizarRut, rutValido } = require('./rut');

// Solo letras (con tildes y ñ), espacios, apóstrofo y guion: "María José O'Higgins", "Pérez-Cotapos"
const PATRON_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;
// RUT escrito: solo números, la K, puntos, guion y espacios
const PATRON_RUT_ESCRITO = /^[0-9kK.\- ]+$/;
// Celular o teléfono chileno: +56 y 9 dígitos (ej: +56912345678)
const PATRON_TELEFONO = /^\+56[0-9]{9}$/;

// Nombre o apellido de una persona: sin números ni símbolos
function nombrePersona(campo, { opcional = false, max = 100 } = {}) {
  let regla = body(campo);
  if (opcional) regla = regla.optional({ values: 'falsy' });
  return regla.isString().trim().isLength({ min: opcional ? 0 : 2, max }).bail()
    .matches(PATRON_NOMBRE);
}

// RUT chileno: solo números y K, con dígito verificador correcto. Queda guardado como 12345678-K
function rutChileno(campo) {
  return body(campo).isString().bail()
    .custom((valor) => PATRON_RUT_ESCRITO.test(valor)).bail()
    .customSanitizer(normalizarRut)
    .custom(rutValido);
}

// Teléfono: se quitan espacios y guiones; debe quedar +56 y 9 dígitos, sin letras
function telefonoChileno(campo) {
  return body(campo).isString().bail()
    .custom((valor) => !/[A-Za-z]/.test(valor)).bail()
    .customSanitizer((valor) => {
      let numeros = String(valor).replace(/[^0-9]/g, '');
      if (numeros.length === 9) numeros = '56' + numeros; // si escribió 912345678
      return '+' + numeros;
    })
    .matches(PATRON_TELEFONO);
}

// Correo electrónico (queda en minúsculas)
function correo(campo = 'correo') {
  return body(campo).isString().trim().toLowerCase().isEmail().isLength({ max: 200 });
}

// Contraseña: entre 8 y 72 caracteres (bcrypt solo usa los primeros 72), con al menos una letra y un número
function contrasena(campo = 'contrasena') {
  return body(campo).isString().isLength({ min: 8, max: 72 }).bail()
    .matches(/[A-Za-z]/).bail()
    .matches(/[0-9]/);
}

// Texto libre obligatorio con largo mínimo y máximo
function textoObligatorio(campo, min, max) {
  return body(campo).isString().trim().isLength({ min, max });
}

module.exports = { PATRON_NOMBRE, nombrePersona, rutChileno, telefonoChileno, correo, contrasena, textoObligatorio };
