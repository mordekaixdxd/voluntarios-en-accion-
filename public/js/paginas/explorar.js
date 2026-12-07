// Página para explorar emergencias (para los voluntarios)
(function () {
  const { api, esc, gravedad, iconoHabilidad, porcentaje, hace, rango, mensaje } = VA;

  const lista = document.getElementById('lista-emergencias');
  const contador = document.getElementById('contador-resultados');
  const selComuna = document.getElementById('filter-comuna');
  const selHabilidad = document.getElementById('filter-habilidad');
  const selGravedad = document.getElementById('filter-urgencia');
  const soloMias = document.getElementById('filtro-mis-habilidades');

  let misHabilidades = null; // se cargan solo si el voluntario marca el filtro

  // Arma la tarjeta de cada emergencia
  function tarjeta(e) {
    const g = gravedad(e.gravedad);
    const libres = Math.max(0, e.cupos - e.ocupados);
    const habilidades = e.habilidades.length
      ? e.habilidades.map((h) => `
          <span class="inline-flex items-center gap-1 bg-surface-container px-2.5 py-1 rounded text-primary font-label-sm text-label-sm">
            <span class="material-symbols-outlined text-[14px]">${iconoHabilidad(h)}</span>${esc(h)}
          </span>`).join('')
      : '<span class="font-label-sm text-label-sm text-on-surface-variant">Sin requisitos especiales</span>';

    return `
      <article class="bg-surface-container-lowest rounded-xl shadow-md flex flex-col justify-between overflow-hidden relative">
        <div class="h-2 w-full ${g.barra}"></div>
        <div class="p-space-lg flex flex-col flex-1 gap-space-md">
          <div class="flex items-center justify-between gap-space-xs">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded ${g.insignia} font-label-sm text-label-sm font-bold uppercase tracking-wide">
              <span class="material-symbols-outlined text-[16px]">${g.icono}</span>${g.etiqueta}
            </span>
            <span class="inline-flex items-center gap-1 text-on-surface-variant font-label-sm text-label-sm">
              <span class="material-symbols-outlined text-[16px]">schedule</span>${esc(hace(e.fecha_publicacion))}
            </span>
          </div>
          <div class="flex flex-col gap-space-xs">
            <div class="flex items-center gap-1.5 text-secondary font-label-md text-label-md">
              <span class="material-symbols-outlined text-[18px]">location_on</span>
              <span>${esc(e.comuna)}, Región Metropolitana</span>
            </div>
            <h2 class="font-headline-sm text-headline-sm text-primary tracking-tight">${esc(e.titulo)}</h2>
          </div>
          <div class="flex items-center gap-space-xs bg-surface-container-low px-space-sm py-space-xs rounded">
            <span class="material-symbols-outlined text-secondary text-[20px]">corporate_fare</span>
            <span class="font-label-md text-label-md text-on-surface font-medium truncate">${esc(e.organizacion)}</span>
            <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-surface-container-highest text-primary font-label-sm text-[10px] font-bold">
              <span class="material-symbols-outlined text-[12px] text-secondary">verified</span>Verificada
            </span>
          </div>
          <div class="w-full h-32 rounded-lg overflow-hidden relative bg-primary-container flex flex-col items-center justify-center gap-1 text-on-primary">
            <span class="material-symbols-outlined text-[48px]">${esc(e.icono)}</span>
            <span class="font-label-md text-label-md">${esc(e.clasificacion)} · ${esc(rango(e.fecha_inicio, e.fecha_termino))}</span>
            <div class="absolute bottom-2 left-2 bg-primary/90 text-on-primary text-label-sm font-label-sm px-2 py-1 rounded flex items-center gap-1">
              <span class="material-symbols-outlined text-[14px]">checklist</span>${e.tareas} ${e.tareas === 1 ? 'tarea' : 'tareas'}
            </div>
          </div>
          <div class="flex flex-col gap-space-xs bg-surface-container-low p-space-sm rounded">
            <div class="flex items-center justify-between font-label-md text-label-md">
              <span class="text-on-surface-variant">Convocatoria de voluntarios</span>
              <span class="font-bold ${g.texto}">${e.ocupados} / ${e.cupos} cupos</span>
            </div>
            <div class="w-full bg-surface-container-high h-2.5 rounded-full overflow-hidden">
              <div class="${g.barra} h-full rounded-full" style="width: ${porcentaje(e.ocupados, e.cupos)}%"></div>
            </div>
            <span class="font-label-sm text-label-sm text-on-surface-variant">${libres === 0 ? 'Cupos completos' : `Quedan ${libres} cupos`}</span>
          </div>
          <div class="flex flex-col gap-space-xs">
            <span class="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider font-bold">Habilidades requeridas</span>
            <div class="flex flex-wrap gap-1.5">${habilidades}</div>
          </div>
        </div>
        <div class="p-space-lg pt-0">
          <a class="w-full h-12 bg-primary text-on-primary hover:bg-primary-container font-label-lg text-label-lg rounded flex items-center justify-center gap-space-xs transition-colors shadow-sm"
             href="DetalleEmergencia.html?id=${encodeURIComponent(e.id)}">
            <span>Ver detalle y tareas</span>
            <span class="material-symbols-outlined text-[20px]">arrow_forward</span>
          </a>
        </div>
      </article>`;
  }

  // Carga las comunas y habilidades de los filtros
  async function cargarCatalogos() {
    const c = await api('/api/catalogos');
    c.comunas.forEach((co) => selComuna.add(new Option(co.nombre, co.id)));
    c.habilidades.forEach((h) => selHabilidad.add(new Option(h.nombre, h.id)));
  }

  // Carga las emergencias según los filtros
  async function cargarEmergencias() {
    mensaje(lista, 'Cargando emergencias...', 'hourglass_top');
    const filtros = new URLSearchParams();
    if (selComuna.value) filtros.set('comuna', selComuna.value);
    if (selHabilidad.value) filtros.set('habilidad', selHabilidad.value);
    if (selGravedad.value) filtros.set('gravedad', selGravedad.value);

    try {
      let emergencias = await api('/api/emergencias?' + filtros.toString());

      if (soloMias && soloMias.checked) {
        if (misHabilidades === null) {
          const panel = await api('/api/voluntario/panel');
          misHabilidades = panel.perfil.habilidades.map((h) => h.nombre);
        }
        emergencias = emergencias.filter((e) =>
          e.habilidades.length === 0 || e.habilidades.some((h) => misHabilidades.includes(h)));
      }

      contador.textContent = `${emergencias.length} ${emergencias.length === 1 ? 'convocatoria' : 'convocatorias'}`;
      if (!emergencias.length) {
        mensaje(lista, 'No hay emergencias activas con esos filtros.', 'search_off');
        return;
      }
      lista.innerHTML = emergencias.map(tarjeta).join('');
    } catch (error) {
      contador.textContent = '0 convocatorias';
      mensaje(lista, error.message, 'error');
    }
  }

  [selComuna, selHabilidad, selGravedad, soloMias].forEach((el) => el && el.addEventListener('change', cargarEmergencias));

  let sesion = null;
  try { sesion = JSON.parse(localStorage.getItem('emergencias_chile_session') || 'null'); } catch (e) {}
  if (soloMias && (!sesion || sesion.rol !== 'voluntario')) soloMias.closest('label').style.display = 'none';

  cargarCatalogos().catch(() => {}).finally(cargarEmergencias);
})();
