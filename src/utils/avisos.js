// Avisos por correo de la página:
//  - avisarEmergenciaCritica: a todos los voluntarios cuando se publica una emergencia CRÍTICA
//  - recordarBorradores: a la organización cuando tiene emergencias guardadas como borrador
const { pool } = require('../db/mysql');
const { enviarCorreo, escapar, fechaLegible } = require('./correo');
const { registrarEvento } = require('./auditoria');

// Dirección de la página para los botones de los correos
const URL_PAGINA = () => process.env.URL_PAGINA || 'http://localhost:3000';
const UN_DIA = 24 * 60 * 60 * 1000;

// Manda correo a todos los voluntarios cuando hay una emergencia crítica
async function avisarEmergenciaCritica(idEmergencia) {
  const [[emergencia]] = await pool.query(
    `SELECT e.titulo, e.punto_encuentro, e.fecha_inicio, co.nombre AS comuna, o.nombre AS organizacion,
            (SELECT COALESCE(SUM(t.cupos_requeridos), 0) FROM tarea t WHERE t.id_emergencia = e.id_emergencia) AS cupos
       FROM emergencia e
       JOIN comuna co ON co.id_comuna = e.id_comuna
       JOIN organizacion o ON o.id_organizacion = e.id_organizacion
      WHERE e.id_emergencia = ? AND e.estado = 'activa' AND e.gravedad = 'critica'`,
    [idEmergencia]
  );
  if (!emergencia) return { enviados: 0 };

  const [voluntarios] = await pool.query(
    `SELECT u.correo FROM usuario u JOIN voluntariado v ON v.id_usuario = u.id_usuario WHERE u.activo = TRUE`
  );

  const resultado = await enviarCorreo({
    para: voluntarios.map((v) => v.correo),
    asunto: `Emergencia CRÍTICA en ${emergencia.comuna}: se necesitan voluntarios urgente`,
    titulo: 'Nueva emergencia crítica',
    parrafos: [
      `<strong>${escapar(emergencia.organizacion)}</strong> publicó una emergencia crítica que requiere voluntarios con urgencia.`,
      `<strong>${escapar(emergencia.titulo)}</strong><br>Comuna: ${escapar(emergencia.comuna)}<br>Punto de encuentro: ${escapar(emergencia.punto_encuentro)}<br>Inicio: ${escapar(fechaLegible(emergencia.fecha_inicio))}<br>Cupos: ${Number(emergencia.cupos)}`,
      'Revisa las tareas y postula si puedes ayudar.'
    ],
    boton: { texto: 'Ver la emergencia', url: `${URL_PAGINA()}/DetalleEmergencia.html?id=${idEmergencia}` }
  });
  await registrarEvento('aviso_emergencia_critica', null, { id_emergencia: idEmergencia, destinatarios: voluntarios.length }, null);
  return resultado;
}

// Para no repetir el recordatorio, se anota cuándo se mandó a cada organización
const ultimoRecordatorio = new Map();

// Recuerda a la organización que tiene borradores sin publicar
async function recordarBorradores({ forzar = false } = {}) {
  const [organizaciones] = await pool.query(
    `SELECT e.id_organizacion, o.nombre AS organizacion,
            GROUP_CONCAT(e.titulo ORDER BY e.fecha_publicacion SEPARATOR '||') AS titulos, COUNT(*) AS total
       FROM emergencia e
       JOIN organizacion o ON o.id_organizacion = e.id_organizacion
      WHERE e.estado = 'borrador'
      GROUP BY e.id_organizacion, o.nombre`
  );

  let avisadas = 0;
  for (const org of organizaciones) {
    const ultimo = ultimoRecordatorio.get(org.id_organizacion) || 0;
    if (!forzar && Date.now() - ultimo < UN_DIA) continue;

    // Se avisa a quienes pueden crear emergencias (el Jefe)
    const [personas] = await pool.query(
      `SELECT u.correo FROM trabajador_organizacion t
         JOIN usuario u ON u.id_usuario = t.id_usuario
         JOIN tipo_cargo c ON c.id_tipo_cargo = t.id_tipo_cargo
        WHERE t.id_organizacion = ? AND t.activo = TRUE AND c.puede_publicar = TRUE`,
      [org.id_organizacion]
    );
    const titulos = String(org.titulos || '').split('||').map((t) => `• ${escapar(t)}`).join('<br>');
    await enviarCorreo({
      para: personas.map((p) => p.correo),
      asunto: `Tienes ${org.total} ${org.total === 1 ? 'emergencia' : 'emergencias'} en borrador`,
      titulo: 'Emergencias sin publicar',
      parrafos: [
        `${escapar(org.organizacion)} tiene emergencias guardadas como borrador. Los voluntarios no las ven hasta que se publiquen:`,
        titulos
      ],
      boton: { texto: 'Revisar borradores', url: `${URL_PAGINA()}/PanelOrganizacion.html` }
    });
    ultimoRecordatorio.set(org.id_organizacion, Date.now());
    avisadas++;
  }
  return { organizaciones: avisadas };
}

// Revisa los borradores una vez al día mientras el servidor esté encendido
function programarRecordatorios() {
  // Revisa los borradores
  const revisar = () => recordarBorradores().catch((error) => console.error('Recordatorio de borradores:', error.message));
  setTimeout(revisar, 60 * 1000);   // un minuto después de encender
  setInterval(revisar, UN_DIA);
}

module.exports = { avisarEmergenciaCritica, recordarBorradores, programarRecordatorios };
