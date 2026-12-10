// Página del administrador: aprobar o rechazar organizaciones
(function () {
  const { api, esc, fecha, mensaje } = VA;

  const lista = document.getElementById('lista-organizaciones');
  const filtro = document.getElementById('filtro-estado');
  const aviso = document.getElementById('mensaje-admin');

  const ESTADO = {
    pendiente: { texto: 'Pendiente', clases: 'bg-surface-container-high text-on-surface-variant' },
    verificado: { texto: 'Verificada', clases: 'bg-secondary-container text-on-secondary-container' },
    rechazado: { texto: 'Rechazada', clases: 'bg-error-container text-on-error-container' }
  };

  // Muestra un aviso arriba de la lista
  function mostrarAviso(texto, esError) {
    aviso.textContent = texto;
    aviso.className = 'font-label-md text-label-md rounded-lg px-space-md py-space-sm ' +
      (esError ? 'bg-error-container text-on-error-container' : 'bg-secondary-container text-on-secondary-container');
  }

  // Arma la tarjeta de cada organización
  function tarjeta(organizacion) {
    const estado = ESTADO[organizacion.estado_verificado];
    const botones = organizacion.estado_verificado === 'pendiente' ? `
      <div class="flex justify-end gap-space-xs pt-space-xs">
        <button type="button" data-id="${organizacion.id}" data-estado="rechazado"
                class="px-space-md py-2 rounded bg-surface-container-high text-on-surface hover:bg-surface-variant font-label-lg text-label-lg">Rechazar</button>
        <button type="button" data-id="${organizacion.id}" data-estado="verificado"
                class="px-space-md py-2 rounded bg-primary text-on-primary hover:bg-primary-container font-label-lg text-label-lg flex items-center gap-1">
          <span class="material-symbols-outlined text-[18px]">verified</span>Verificar</button>
      </div>` : `<p class="text-label-sm text-on-surface-variant text-right">Revisada el ${esc(fecha(organizacion.fecha_verificacion))}</p>`;

    return `
      <article class="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col gap-space-sm">
        <div class="flex items-start justify-between gap-space-sm">
          <div>
            <h2 class="font-headline-sm text-headline-sm text-primary">${esc(organizacion.nombre)}</h2>
            <p class="text-label-md text-on-surface-variant">${esc(organizacion.razon_social)} · ${esc(organizacion.tipo)}${organizacion.nombre_fantasia ? ` · Nombre ficticio: ${esc(organizacion.nombre_fantasia)}` : ''}</p>
          </div>
          <span class="px-2.5 py-1 rounded font-label-sm text-label-sm font-bold ${estado.clases}">${estado.texto}</span>
        </div>
        <dl class="grid grid-cols-2 gap-x-space-md gap-y-1 text-body-md bg-surface-container-low rounded p-space-sm">
          <dt class="text-on-surface-variant">RUT</dt><dd class="font-mono">${esc(organizacion.rut)}</dd>
          <dt class="text-on-surface-variant">Comuna</dt><dd>${esc(organizacion.comuna)}</dd>
          <dt class="text-on-surface-variant">Dirección</dt><dd>${esc(organizacion.direccion || '—')}</dd>
          <dt class="text-on-surface-variant">Celular</dt><dd>${esc(organizacion.telefono)}</dd>
          <dt class="text-on-surface-variant">Representante</dt><dd>${esc(organizacion.jefe || '—')} (${esc(organizacion.rut_jefe || '—')})</dd>
          <dt class="text-on-surface-variant">Correo</dt><dd class="break-all">${esc(organizacion.correo || '—')}</dd>
        </dl>
        ${organizacion.descripcion ? `<p class="text-body-md text-on-surface-variant">${esc(organizacion.descripcion)}</p>` : ''}
        ${botones}
      </article>`;
  }

  // Carga las organizaciones según el filtro elegido
  async function cargar() {
    mensaje(lista, 'Cargando organizaciones...', 'hourglass_top');
    try {
      const parametro = filtro.value ? '?estado=' + encodeURIComponent(filtro.value) : '';
      const organizaciones = await api('/api/admin/organizaciones' + parametro);
      if (!organizaciones.length) return mensaje(lista, 'No hay organizaciones en este estado.', 'task_alt');
      lista.innerHTML = organizaciones.map(tarjeta).join('');
    } catch (error) {
      mensaje(lista, error.message, 'error');
    }
  }

  lista.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('button[data-estado]');
    if (!boton) return;
    boton.disabled = true;
    try {
      const respuesta = await fetch(`/api/admin/organizaciones/${boton.dataset.id}/verificar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: boton.dataset.estado })
      });
      const datos = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) throw new Error(datos.error || 'No se pudo actualizar');
      mostrarAviso(boton.dataset.estado === 'verificado' ? 'Organización verificada.' : 'Organización rechazada.');
      cargar();
    } catch (error) {
      boton.disabled = false;
      mostrarAviso(error.message, true);
    }
  });

  filtro.addEventListener('change', cargar);
  cargar();
})();
