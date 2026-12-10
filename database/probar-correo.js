// Envía un correo de prueba para revisar que el Gmail del .env funcione. Se corre con: npm run probar-correo
// Opcional: npm run probar-correo -- otro@correo.cl  (si no, se envía al mismo CORREO_USUARIO)
require('../src/utils/cargarConfig');
const { enviarCorreo, revisarCorreo } = require('../src/utils/correo');

// Revisa la conexión con Gmail y manda el correo de prueba
async function probar() {
  const estado = await revisarCorreo();
  if (!estado.configurado) {
    console.log('Falta CORREO_USUARIO o CORREO_CONTRASENA en el .env');
    return;
  }
  if (!estado.ok) {
    console.log('Gmail rechazó la conexión:', estado.error);
    console.log('Revisa que CORREO_CONTRASENA sea una contraseña de aplicación (16 letras), no tu contraseña normal.');
    return;
  }
  const para = process.argv[2] || process.env.CORREO_USUARIO;
  const resultado = await enviarCorreo({
    para,
    asunto: 'Correo de prueba · Voluntarios en Acción',
    titulo: 'El correo funciona',
    parrafos: ['Si lees esto, la página ya puede enviar correos con esta cuenta de Gmail.']
  });
  console.log(resultado.enviados ? `Correo enviado a ${para}. Revisa la bandeja (y Spam).` : 'No se pudo enviar el correo.');
}

probar();
