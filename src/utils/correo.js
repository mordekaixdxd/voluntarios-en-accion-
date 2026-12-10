// Envío de correos de la página con Gmail (nodemailer).
// Si en el .env no están CORREO_USUARIO y CORREO_CONTRASENA, el correo solo se muestra en la terminal.
const nodemailer = require('nodemailer');

let transporte = null;

// Prepara la conexión con Gmail
function obtenerTransporte() {
  if (transporte) return transporte;
  if (!process.env.CORREO_USUARIO || !process.env.CORREO_CONTRASENA) return null;
  transporte = nodemailer.createTransport({
    service: 'gmail',
    // La contraseña de aplicación de Google se muestra con espacios ("abcd efgh ..."): se quitan
    auth: { user: process.env.CORREO_USUARIO.trim(), pass: process.env.CORREO_CONTRASENA.replace(/\s/g, '') }
  });
  return transporte;
}

// Escapa texto antes de ponerlo en el HTML del correo
function escapar(texto) {
  return String(texto === null || texto === undefined ? '' : texto)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Deja el texto normal para la versión sin formato del correo (quita etiquetas y "&amp;")
function aTextoPlano(html) {
  return String(html).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/\n\s+/g, '\n')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

// Fecha y hora legibles para los correos: "sáb 12 dic, 09:00"
function fechaLegible(valor) {
  const fecha = new Date(String(valor).replace(' ', 'T'));
  if (isNaN(fecha)) return String(valor || '');
  return fecha.toLocaleString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
}

// Plantilla simple con los colores de la página
function plantilla(titulo, parrafos, boton) {
  const cuerpo = parrafos.map((p) => `<p style="margin:0 0 12px;line-height:1.5">${p}</p>`).join('');
  const enlace = boton
    ? `<p style="margin:20px 0"><a href="${escapar(boton.url)}" style="background:#1d3557;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600">${escapar(boton.texto)}</a></p>`
    : '';
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;color:#141d23">
    <div style="background:#031f41;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;font-weight:700">Voluntarios en Acción</div>
    <div style="border:1px solid #dbe4ed;border-top:0;padding:20px;border-radius:0 0 8px 8px">
      <h2 style="margin:0 0 16px;font-size:20px">${escapar(titulo)}</h2>${cuerpo}${enlace}
      <p style="margin:16px 0 0;font-size:12px;color:#44474e">Recibes este correo porque tienes una cuenta en Voluntarios en Acción.</p>
    </div></div>`;
}

// Envía un correo. "para" puede ser un correo o una lista.
// Con muchos destinatarios se usa copia oculta (BCC) en grupos de 50: nadie ve los correos de los demás.
async function enviarCorreo({ para, asunto, titulo, parrafos, boton }) {
  const lista = (Array.isArray(para) ? para : [para]).filter(Boolean);
  if (!lista.length) return { enviados: 0 };
  const html = plantilla(titulo || asunto, parrafos || [], boton);
  const textoPlano = [titulo || asunto, ...(parrafos || []).map(aTextoPlano), boton ? boton.url : '']
    .filter(Boolean).join('\n\n');

  const correo = obtenerTransporte();
  if (!correo) {
    console.log(`\n[correo simulado] Para: ${lista.join(', ')}\nAsunto: ${asunto}\n${textoPlano}\n`);
    return { enviados: 0, simulado: true };
  }

  let enviados = 0;
  for (let i = 0; i < lista.length; i += 50) {
    const grupo = lista.slice(i, i + 50);
    try {
      // Un solo destinatario: va directo. Varios: en copia oculta para que nadie vea los correos de los demás
      const destinatarios = grupo.length === 1 ? { to: grupo[0] } : { to: process.env.CORREO_USUARIO, bcc: grupo };
      await correo.sendMail({
        from: `"Voluntarios en Acción" <${process.env.CORREO_USUARIO}>`,
        ...destinatarios,
        subject: asunto,
        text: textoPlano,
        html
      });
      enviados += grupo.length;
    } catch (error) {
      console.error('No se pudo enviar el correo:', error.message);
    }
  }
  return { enviados };
}

// Revisa al arrancar si el Gmail del .env funciona (usuario y contraseña de aplicación)
async function revisarCorreo() {
  const correo = obtenerTransporte();
  if (!correo) return { configurado: false };
  try {
    await correo.verify();
    return { configurado: true, ok: true };
  } catch (error) {
    return { configurado: true, ok: false, error: error.message };
  }
}

module.exports = { enviarCorreo, escapar, revisarCorreo, fechaLegible };
