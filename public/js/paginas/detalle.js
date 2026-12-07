// Página del detalle de una emergencia (para los voluntarios)
(function () {
  const { api, esc, rellenar, gravedad, iconoHabilidad, porcentaje, fecha, fechaCorta, hora, rango, hace, parametro, mensaje, estadoPostulacion } = VA;

  const listaTareas = document.getElementById('lista-tareas');
  const modal = document.getElementById('modal-postulacion');

  const ESTADO_EMERGENCIA = { activa: 'En curso', borrador: 'Borrador', cerrada: 'Cerrada' };
  let sesion = null;
  try { sesion = JSON.parse(localStorage.getItem('emergencias_chile_session') || 'null'); } catch (e) {}

  // Botón de cada tarea (postular o ver el estado de la postulación)
  function botonTarea(t) {
    const libres = t.cupos - t.ocupados;
    if (t.mi_estado) {
      const est = estadoPostulacion(t.mi_estado);
      return `<span class="w-full sm:w-auto px-space-lg py-2.5 ${est.clases} font-label-lg text-label-lg rounded-lg flex items-center justify-center gap-space-xs">
                <span class="material-symbols-outlined text-[20px]">${est.icono}</span>Tu postulación: ${est.etiqueta}</span>`;
    }
    if (libres <= 0) {
      return `<button class="w-full sm:w-auto px-space-lg py-2.5 bg-surface-container-high text-outline font-label-lg text-label-lg rounded-lg cursor-not-allowed flex items-center justify-center gap-space-xs" type="button" disabled>
                <span class="material-symbols-outlined text-[20px]">check_circle</span>Cupos completos</button>`;
    }
    if (sesion && sesion.rol !== 'voluntario') return '';
    return `<button class="w-full sm:w-auto px-space-lg py-2.5 bg-primary text-on-primary font-label-lg text-label-lg rounded-lg hover:bg-primary-container transition-all flex items-center justify-center gap-space-xs shadow-md"
                    type="button" data-postular="${t.id}">
              <span class="material-symbols-outlined text-[20px]">how_to_reg</span>Postular a esta tarea</button>`;
  }

  // Arma la tarjeta de cada tarea
  function tarjetaTarea(t) {
    const libres = Math.max(0, t.cupos - t.ocupados);
    const habilidades = t.habilidades.map((h) => `
      <span class="px-2.5 py-1 bg-surface-container text-primary font-label-md text-label-md rounded-md flex items-center gap-1">
        <span class="material-symbols-outlined text-[16px] text-secondary">${iconoHabilidad(h)}</span>${esc(h)}
      </span>`).join('') || '<span class="font-label-md text-label-md text-on-surface-variant">Ninguna en especial</span>';
    const pasos = t.instrucciones.length
      ? `<ol class="list-decimal list-inside font-body-md text-body-md text-on-surface-variant flex flex-col gap-1">${t.instrucciones.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>`
      : '';
    return `
      <div class="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
        <div class="flex flex-wrap items-start justify-between gap-space-sm">
          <div class="flex flex-col gap-1 max-w-xl">
            <div class="flex items-center gap-space-xs">
              <span class="px-2.5 py-0.5 rounded text-[11px] font-bold bg-surface-container-highest text-secondary uppercase tracking-wider">${esc(fechaCorta(t.horario_inicio))}</span>
              ${t.requisitos ? `<span class="px-2.5 py-0.5 rounded text-[11px] font-bold bg-surface-container text-on-surface uppercase tracking-wider">${esc(t.requisitos)}</span>` : ''}
            </div>
            <h3 class="font-headline-sm text-headline-sm text-primary pt-1">${esc(t.titulo)}</h3>
            <p class="font-body-md text-body-md text-on-surface-variant">${esc(t.descripcion)}</p>
          </div>
          <div class="bg-surface-container-low px-space-md py-space-sm rounded-lg flex flex-col items-end min-w-[140px]">
            <span class="font-label-sm text-label-sm text-outline">Disponibilidad</span>
            <span class="font-headline-sm text-headline-sm text-secondary font-bold">${t.ocupados} de ${t.cupos} tomados</span>
            <span class="font-label-sm text-label-sm text-on-surface-variant font-medium">${libres ? `Quedan ${libres} cupos` : 'Completado'}</span>
          </div>
        </div>
        <div class="w-full bg-surface-container-high h-2 rounded-full overflow-hidden">
          <div class="bg-secondary h-full rounded-full" style="width: ${porcentaje(t.ocupados, t.cupos)}%;"></div>
        </div>
        ${pasos}
        <div class="flex flex-wrap items-center justify-between gap-space-md pt-space-xs">
          <div class="flex flex-wrap items-center gap-space-xs">
            <span class="font-label-sm text-label-sm uppercase tracking-wider text-outline">Habilidades requeridas:</span>${habilidades}
          </div>
          <div class="flex items-center gap-space-sm text-on-surface-variant font-label-md text-label-md">
            <span class="material-symbols-outlined text-[20px] text-primary">schedule</span>
            <span class="font-semibold text-on-surface">${esc(fechaCorta(t.horario_inicio))} ${esc(hora(t.horario_inicio))} - ${esc(hora(t.horario_termino))}</span>
          </div>
        </div>
        <div class="pt-space-xs flex justify-end">${botonTarea(t)}</div>
      </div>`;
  }

  // Saca las iniciales de un nombre (ej: Camila Valenzuela -> CV)
  function iniciales(nombre) {
    return nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  }

  // Carga los datos de la emergencia y sus tareas
  async function cargar() {
    const id = parametro('id');
    if (!id || !/^\d+$/.test(id)) {
      mensaje(listaTareas, 'Falta el número de la emergencia. Vuelve a Explorar Emergencias.', 'error');
      return;
    }
    let datos;
    try {
      datos = await api('/api/emergencias/' + id);
    } catch (error) {
      mensaje(listaTareas, error.message, 'error');
      VA.poner(document.querySelector('[data-campo="titulo"]'), error.message);
      return;
    }
    const e = datos.emergencia;
    const g = gravedad(e.gravedad);
    document.title = e.titulo + ' · Voluntarios en Acción';

    rellenar(document, {
      codigo: `Emergencia N° ${e.id} · ${ESTADO_EMERGENCIA[e.estado] || e.estado}`,
      publicado: 'Publicada ' + hace(e.fecha_publicacion).toLowerCase(),
      gravedad: g.etiqueta,
      clasificacion: e.clasificacion,
      id_texto: 'ID: ' + e.id,
      titulo: e.titulo,
      organizacion: e.organizacion.nombre,
      ubicacion: `Comuna de ${e.comuna}, Región Metropolitana`,
      fechas: rango(e.fecha_inicio, e.fecha_termino),
      cupos_texto: `${e.cupos} voluntarios`,
      ocupados_texto: `${e.ocupados} / ${e.cupos}`,
      estado_texto: ESTADO_EMERGENCIA[e.estado] || e.estado,
      descripcion: e.descripcion,
      punto_encuentro: e.punto_encuentro,
      punto_comuna: `${e.comuna}, Región Metropolitana`,
      referencia: e.referencia_acceso || '',
      nota_acceso: 'Llega 15 minutos antes y preséntate con el encargado. Lleva tu cédula de identidad.',
      encargado: e.encargado.nombre,
      iniciales_encargado: iniciales(e.encargado.nombre),
      cargo_encargado: e.encargado.cargo,
      telefono_encargado: e.encargado.telefono || 'Teléfono visible una vez aceptada la postulación',
      rut_organizacion: e.organizacion.rut,
      tipo_organizacion: e.organizacion.tipo,
      direccion_organizacion: e.organizacion.direccion || '—',
      verificacion_texto: e.organizacion.verificada
        ? 'Organización verificada por Voluntarios en Acción.'
        : 'Organización con verificación pendiente.'
    });

    const insignia = document.getElementById('insignia-gravedad');
    if (insignia && e.gravedad !== 'alta') insignia.className = insignia.className.replace('bg-tertiary-container text-on-tertiary', g.insignia);
    const icono = document.getElementById('icono-clasificacion');
    if (icono) icono.textContent = e.icono;

    const mapa = document.getElementById('enlace-mapa');
    if (mapa) mapa.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${e.punto_encuentro}, ${e.comuna}, Chile`);

    if (e.encargado.telefono) {
      const caja = document.querySelector('[data-campo="telefono_encargado"]').parentElement;
      const candado = caja.querySelector('.material-symbols-outlined');
      if (candado) candado.textContent = 'call';
    }

    listaTareas.innerHTML = datos.tareas.length
      ? datos.tareas.map(tarjetaTarea).join('')
      : '<p class="text-on-surface-variant">Esta emergencia todavía no tiene tareas.</p>';

    listaTareas.addEventListener('click', (ev) => {
      const boton = ev.target.closest('[data-postular]');
      if (!boton || !modal) return;
      if (!sesion) { location.href = 'InicioSesion.html'; return; }
      const t = datos.tareas.find((x) => String(x.id) === boton.getAttribute('data-postular'));
      rellenar(modal, {
        modal_tarea: 'Tarea: ' + t.titulo,
        modal_tarea_nombre: t.titulo,
        modal_lugar: `${e.punto_encuentro} (${e.comuna})`,
        modal_turno: `${fecha(t.horario_inicio)}, ${hora(t.horario_inicio)} a ${hora(t.horario_termino)} hrs`
      });
      modal.classList.remove('hidden');
    });
  }

  if (modal) {
    // Cierra la ventana emergente
    const cerrar = () => modal.classList.add('hidden');
    ['btn-cerrar-modal', 'btn-cancelar-modal', 'btn-confirmar-modal'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', cerrar);
    });
    modal.addEventListener('click', (ev) => { if (ev.target === modal) cerrar(); });
  }
  const cerrarToast = document.getElementById('btn-cerrar-toast');
  if (cerrarToast) cerrarToast.addEventListener('click', () => document.getElementById('toast-feedback').classList.add('hidden'));

  cargar();
})();
