
(function () {
  const { api, esc, rellenar, gravedad, porcentaje, hace, rango, mensaje, iconoHabilidad } = VA;

  const listaEmergencias = document.getElementById('lista-emergencias-org');
  const listaPostulantes = document.getElementById('lista-postulantes');
  const listaComunas = document.getElementById('lista-comunas');

  const ESTADO = {
    activa: { etiqueta: 'Activa', clases: '' },
    borrador: { etiqueta: 'Borrador', clases: 'bg-surface-container-high text-on-surface-variant' },
    cerrada: { etiqueta: 'Cerrada', clases: 'bg-surface-container text-outline' }
  };
  const VERIFICACION = {
    verificado: 'Organización verificada',
    pendiente: 'Verificación pendiente',
    rechazado: 'Verificación rechazada'
  };

  function tarjetaEmergencia(e) {
    const g = gravedad(e.gravedad);
    const est = ESTADO[e.estado] || ESTADO.activa;
    const insignia = e.estado === 'activa' ? g.insignia : est.clases;
    const pct = porcentaje(e.ocupados, e.cupos);
    return `
      <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col gap-space-sm relative overflow-hidden hover:shadow-md transition-all">
        <div class="absolute top-0 left-0 bottom-0 w-1.5 ${e.estado === 'activa' ? g.barra : 'bg-outline-variant'}"></div>
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pl-2">
          <div class="flex flex-col">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold ${insignia}">
                <span class="material-symbols-outlined text-[14px]">${esc(e.icono)}</span>${esc(g.etiqueta)} / ${esc(est.etiqueta)}
              </span>
              <span class="text-on-surface-variant font-body-md text-body-md text-xs flex items-center gap-1">
                <span class="material-symbols-outlined text-[14px]">location_on</span>${esc(e.comuna)}
              </span>
            </div>
            <h3 class="font-headline-sm text-headline-sm text-on-surface mt-1">${esc(e.titulo)}</h3>
          </div>
          ${e.pendientes ? `
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-label-sm self-start">
            <span class="material-symbols-outlined text-[14px]">pending_actions</span>${e.pendientes} ${e.pendientes === 1 ? 'postulación pendiente' : 'postulaciones pendientes'}
          </span>` : ''}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-space-sm py-2 bg-surface-container-low px-space-sm rounded pl-3">
          <div class="flex flex-col">
            <span class="font-label-sm text-label-sm text-on-surface-variant">Encargado/a</span>
            <span class="font-title-md text-title-md text-primary font-bold">${esc(e.encargado)}</span>
          </div>
          <div class="flex flex-col sm:col-span-2">
            <div class="flex justify-between items-center mb-1">
              <span class="font-label-sm text-label-sm text-on-surface-variant">Ocupación de voluntarios</span>
              <span class="font-label-md text-label-md text-primary font-bold">${e.ocupados} / ${e.cupos} cupos (${pct}%)</span>
            </div>
            <div class="w-full bg-surface-container-highest rounded-full h-2 overflow-hidden">
              <div class="bg-secondary h-2 rounded-full" style="width: ${pct}%"></div>
            </div>
          </div>
        </div>
        <div class="flex items-center justify-between pt-2 border-t border-surface-container pl-2">
          <span class="text-xs text-on-surface-variant flex items-center gap-1">
            <span class="material-symbols-outlined text-[16px]">schedule</span>${esc(rango(e.fecha_inicio, e.fecha_termino))}
          </span>
          <a class="inline-flex items-center gap-1.5 px-space-md py-2 bg-primary-container text-on-primary font-label-md text-label-md rounded shadow-sm hover:bg-primary transition-colors"
             href="GestionEmergencia.html?id=${encodeURIComponent(e.id)}">
            <span class="material-symbols-outlined text-[18px]">tune</span>Administrar emergencia
          </a>
        </div>
      </div>`;
  }

  function tarjetaPostulante(p) {
    const iniciales = p.nombre.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
    const habilidades = p.habilidades.slice(0, 3).map((h) =>
      `<span class="inline-flex items-center gap-0.5"><span class="material-symbols-outlined text-[13px]">${iconoHabilidad(h)}</span>${esc(h)}</span>`).join(' · ');
    return `
      <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-sm flex flex-col gap-2 relative border-l-4 border-secondary">
        <div class="flex items-start justify-between">
          <div class="flex items-center gap-space-xs">
            <div class="w-10 h-10 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-bold">${esc(iniciales)}</div>
            <div class="flex flex-col">
              <span class="font-label-lg text-label-lg text-on-surface leading-tight">${esc(p.nombre)}</span>
              <span class="text-xs text-secondary font-medium">${esc(p.edad)} años · ${esc(p.comuna)}</span>
            </div>
          </div>
          <span class="text-[11px] font-mono text-outline">${esc(hace(p.fecha_postulacion))}</span>
        </div>
        <div class="bg-surface-container-low p-2 rounded text-xs flex flex-col gap-1 text-on-surface-variant">
          <p><strong>Emergencia:</strong> ${esc(p.emergencia)}</p>
          <p><strong>Tarea:</strong> ${esc(p.tarea)}</p>
          <p><strong>Habilidades:</strong> ${habilidades || 'Sin registrar'}</p>
        </div>
        <a class="w-full py-1.5 px-2 bg-secondary text-on-secondary rounded font-label-md text-label-md flex items-center justify-center gap-1 hover:bg-secondary/90 transition-colors"
           href="GestionEmergencia.html?id=${encodeURIComponent(p.id_emergencia)}">
          <span class="material-symbols-outlined text-[16px]">fact_check</span>Revisar postulación
        </a>
      </div>`;
  }

  async function cargar() {
    let datos;
    try {
      datos = await api('/api/organizacion/panel');
    } catch (error) {
      mensaje(listaEmergencias, error.message, 'error');
      mensaje(listaPostulantes, error.message, 'error');
      return;
    }
    const { organizacion: o, miembro, kpis, emergencias, postulantes } = datos;
    const borradores = emergencias.filter((e) => e.estado === 'borrador').length;
    const activas = emergencias.filter((e) => e.estado === 'activa');
    const comunas = [...new Set(activas.map((e) => e.comuna))];

    rellenar(document, {
      org_nombre: o.nombre,
      estado_verificado: VERIFICACION[o.estado_verificado],
      rut: o.rut,
      tipo: o.tipo,
      comuna_texto: `${o.comuna}, Región Metropolitana`,
      kpi_activas: kpis.emergencias_activas,
      kpi_activas_texto: 'En curso',
      kpi_borradores: `${borradores} ${borradores === 1 ? 'borrador' : 'borradores'}`,
      kpi_pendientes: kpis.pendientes,
      kpi_pendientes_texto: kpis.pendientes ? 'Por revisar' : 'Al día',
      kpi_voluntarios: kpis.voluntarios_activos,
      miembro_nombre: 'Sesión: ' + miembro.nombre,
      miembro_cargo: 'Cargo: ' + miembro.cargo,
      kpi_horas: kpis.horas.toFixed(1),
      kpi_horas_texto: 'acumuladas',
      total_emergencias: `${emergencias.length} registradas`,
      comunas_resumen: comunas.length ? `${comunas.length} ${comunas.length === 1 ? 'comuna' : 'comunas'}` : 'Ninguna',
      total_pendientes: `${kpis.pendientes} pendientes`
    });

    if (o.estado_verificado !== 'verificado') {
      const insignia = document.querySelector('[data-campo="estado_verificado"]');
      insignia.className = insignia.className.replace('bg-secondary-container text-on-secondary-container', 'bg-error-container text-on-error-container');
    }

    const publicar = document.getElementById('btn-publicar');
    if (publicar && (!miembro.permisos.publicar || o.estado_verificado !== 'verificado')) publicar.classList.add('hidden');

    listaEmergencias.innerHTML = emergencias.length
      ? emergencias.map(tarjetaEmergencia).join('')
      : '<p class="text-on-surface-variant py-space-md">Aún no hay emergencias. Usa "Publicar nueva emergencia".</p>';

    listaPostulantes.innerHTML = postulantes.length
      ? postulantes.map(tarjetaPostulante).join('')
      : '<p class="text-on-surface-variant py-space-md">No hay postulaciones pendientes.</p>';

    listaComunas.innerHTML = comunas.length
      ? comunas.map((c) => `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container text-primary font-label-md text-label-md">
          <span class="material-symbols-outlined text-[16px] text-secondary">location_on</span>${esc(c)}</span>`).join('')
      : '<span class="text-on-surface-variant text-xs">Sin emergencias activas.</span>';
  }

  cargar();
})();
