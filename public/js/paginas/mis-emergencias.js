// Página "Mis emergencias" (para los voluntarios)
(function () {
  const { api, enviar, esc, rellenar, gravedad, estadoPostulacion, fecha, fechaCorta, hora, fechaHora, aFecha, porcentaje } = VA;

  const tablaPostulaciones = document.getElementById('tabla-postulaciones');
  const tablaHistorial = document.getElementById('tabla-historial');

  // Muestra una fila de "no hay datos" en una tabla
  function filaVacia(tbody, columnas, texto) {
    tbody.innerHTML = `<tr><td class="py-space-md px-space-md text-center text-on-surface-variant" colspan="${columnas}">${esc(texto)}</td></tr>`;
  }

  // Fila de cada postulación del voluntario
  function filaPostulacion(p) {
    const est = estadoPostulacion(p.estado);
    let accion = '<span class="font-label-sm text-label-sm text-on-surface-variant font-medium">—</span>';
    const empezada = VA.aFecha(p.horario_inicio) && VA.aFecha(p.horario_inicio) <= new Date();
    const botonCancelar = `<button class="px-3 py-1.5 rounded text-error hover:bg-error-container hover:text-on-error-container font-label-md text-label-md font-semibold transition-colors inline-flex items-center gap-1"
                        type="button" data-cancelar="${p.id}" title="Cancelar esta postulación">
                  <span class="material-symbols-outlined text-[16px]">cancel</span>Cancelar</button>`;
    if (p.estado === 'pendiente' && !empezada) {
      accion = botonCancelar;
    } else if (p.estado === 'aceptada' && p.hora_salida) {
      accion = `<span class="font-label-sm text-label-sm text-secondary font-semibold">Turno terminado (${Number(p.horas).toFixed(2)} h)</span>`;
    } else if (p.estado === 'aceptada' && p.hora_ingreso) {
      accion = `<span class="inline-flex items-center gap-1 px-2 py-1 rounded bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-bold">
                  <span class="material-symbols-outlined text-[14px]">directions_run</span>En terreno desde ${esc(hora(p.hora_ingreso))}</span>`;
    } else if (p.estado === 'aceptada' && p.puede_llegar) {
      accion = `<button class="px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label-md text-label-md font-semibold inline-flex items-center gap-1"
                        type="button" data-llegada="${p.id}">
                  <span class="material-symbols-outlined text-[16px]">login</span>Marcar llegada</button>`;
    } else if (p.estado === 'aceptada' && !empezada) {
      accion = `<a class="font-label-md text-label-md text-secondary font-semibold hover:underline mr-space-sm" href="DetalleEmergencia.html?id=${p.id_emergencia}">Ver detalle</a>` + botonCancelar;
    } else if (p.estado === 'aceptada') {
      accion = `<a class="font-label-md text-label-md text-secondary font-semibold hover:underline" href="DetalleEmergencia.html?id=${p.id_emergencia}">Ver detalle</a>`;
    } else if ((p.estado === 'rechazada' || p.estado === 'retirada') && p.motivo_rechazo) {
      accion = `<span class="font-label-sm text-label-sm text-on-surface-variant">${esc(p.motivo_rechazo)}</span>`;
    }
    return `
      <tr class="hover:bg-surface-container-low/50 transition-colors">
        <td class="py-space-md px-space-md">
          <div class="flex flex-col">
            <a class="font-label-lg text-label-lg text-primary font-bold hover:underline" href="DetalleEmergencia.html?id=${p.id_emergencia}">${esc(p.emergencia)}</a>
            <span class="font-label-sm text-label-sm text-on-surface-variant">${esc(p.comuna)} · ${esc(p.organizacion)}</span>
          </div>
        </td>
        <td class="py-space-md px-space-md">
          <div class="flex items-center gap-1.5 text-on-surface">
            <span class="material-symbols-outlined text-secondary text-[18px]">assignment</span>
            <span>${esc(p.tarea)}</span>
          </div>
        </td>
        <td class="py-space-md px-space-md whitespace-nowrap text-on-surface-variant">${esc(fechaHora(p.fecha_postulacion))} hrs</td>
        <td class="py-space-md px-space-md whitespace-nowrap">
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded ${est.clases} font-label-sm text-label-sm font-bold">
            <span class="material-symbols-outlined text-[14px]">${est.icono}</span>${est.etiqueta}
          </span>
        </td>
        <td class="py-space-md px-space-md text-right whitespace-nowrap">${accion}</td>
      </tr>`;
  }

  // Fila del historial de emergencias anteriores
  function filaHistorial(h) {
    return `
      <tr class="hover:bg-surface-container-low/50 transition-colors">
        <td class="py-space-md px-space-md whitespace-nowrap font-label-md text-label-md text-on-surface font-semibold">${esc(fecha(h.hora_ingreso))}</td>
        <td class="py-space-md px-space-md">
          <div class="flex flex-col">
            <span class="font-label-md text-label-md text-primary font-bold">${esc(h.emergencia)}</span>
            <span class="font-label-sm text-label-sm text-on-surface-variant">${esc(h.comuna)}, Región Metropolitana</span>
          </div>
        </td>
        <td class="py-space-md px-space-md"><span class="text-on-surface">${esc(h.tarea)}</span></td>
        <td class="py-space-md px-space-md text-center whitespace-nowrap font-mono text-on-surface-variant">${esc(hora(h.hora_ingreso))} hrs</td>
        <td class="py-space-md px-space-md text-center whitespace-nowrap font-mono text-on-surface-variant">${esc(hora(h.hora_salida))} hrs</td>
        <td class="py-space-md px-space-md text-right whitespace-nowrap">
          <div class="inline-flex items-center gap-1.5 bg-secondary-container/40 px-2.5 py-1 rounded text-on-secondary-container font-label-md text-label-md font-bold">
            <span class="material-symbols-outlined text-[16px] text-secondary">verified</span>
            <span>${h.horas.toFixed(2)} hrs</span>
          </div>
        </td>
      </tr>`;
  }

  // Inicia el reloj del turno en terreno
  function iniciarCronometro(a) {
    const reloj = document.getElementById('live-timer');
    const barra = document.getElementById('shift-progress');
    const inicioTurno = aFecha(a.horario_inicio);
    const finTurno = aFecha(a.horario_termino);
    const ingreso = aFecha(a.hora_ingreso);
    const totalMs = finTurno - inicioTurno;
    const dos = (n) => String(n).padStart(2, '0');

    // Actualiza el reloj cada segundo
    function tic() {
      if (!ingreso) {
        reloj.textContent = '00:00:00';
        return;
      }
      const ms = Math.max(0, Date.now() - ingreso.getTime());
      const s = Math.floor(ms / 1000);
      reloj.textContent = `${dos(Math.floor(s / 3600))}:${dos(Math.floor((s % 3600) / 60))}:${dos(s % 60)}`;
      const avance = porcentaje(ms, totalMs);
      barra.style.width = avance + '%';
      VA.poner(document.querySelector('[data-campo="avance"]'), `${avance}% completado`);
    }
    tic();
    if (ingreso) setInterval(tic, 1000);
  }

  let turnoActual = null;

  // Muestra las advertencias por atraso (y si quedó bloqueado en alguna organización)
  function mostrarAdvertencias(advertencias) {
    let caja = document.getElementById('caja-advertencias');
    if (!advertencias.length) { if (caja) caja.remove(); return; }
    if (!caja) {
      caja = document.createElement('div');
      caja.id = 'caja-advertencias';
      const activa = document.getElementById('seccion-activa');
      activa.parentElement.insertBefore(caja, activa);
    }
    caja.className = 'flex flex-col gap-space-xs p-space-md rounded-xl bg-error-container/40 text-on-error-container';
    caja.innerHTML = `
      <div class="flex items-center gap-2 font-label-lg text-label-lg font-bold">
        <span class="material-symbols-outlined">warning</span>Advertencias por atraso
      </div>
      ${advertencias.map((a) => `
        <p class="font-body-md text-body-md">
          <strong>${esc(a.organizacion)}:</strong> ${a.total} de 3 advertencias.
          ${a.bloqueo ? `<strong>Fuiste retirado y ya no puedes postular a sus emergencias.</strong>` : 'Llega a la hora: con 3 advertencias quedas fuera de sus emergencias.'}
        </p>`).join('')}`;
  }

  // Muestra el turno que el voluntario tiene ahora
  function mostrarActiva(a) {
    const seccion = document.getElementById('seccion-activa');
    if (!a) {
      seccion.classList.add('hidden');
      document.getElementById('sin-activa').classList.remove('hidden');
      return;
    }
    const g = gravedad(a.gravedad);
    const horasTurno = (aFecha(a.horario_termino) - aFecha(a.horario_inicio)) / 3600000;
    rellenar(seccion, {
      activa_prioridad: `Gravedad ${g.etiqueta.toLowerCase()}`,
      activa_tipo: `${a.organizacion} / ${a.comuna}`,
      activa_titulo: a.emergencia,
      activa_tarea: a.tarea,
      activa_turno: `Turno: ${fechaCorta(a.horario_inicio)} ${hora(a.horario_inicio)} - ${fechaCorta(a.horario_termino)} ${hora(a.horario_termino)}`,
      activa_comuna: a.comuna,
      activa_punto: a.punto_encuentro,
      activa_referencia: a.referencia_acceso ? 'Referencia: ' + a.referencia_acceso : '',
      activa_encargado: a.encargado,
      activa_telefono: a.telefono_encargado,
      activa_organizacion: a.organizacion,
      activa_estado: a.hora_ingreso ? 'Turno en curso' : 'Turno por comenzar',
      hora_ingreso: a.hora_ingreso ? hora(a.hora_ingreso) + ' hrs' : 'Aún no marcas ingreso',
      meta_turno: `Meta de turno: ${horasTurno.toFixed(2)} hrs`,
      avance: '0% completado'
    });
    const tel = document.getElementById('enlace-telefono');
    if (tel) tel.href = 'tel:' + String(a.telefono_encargado).replace(/\s/g, '');

    const pasos = document.getElementById('lista-protocolo');
    pasos.innerHTML = (a.instrucciones.length ? a.instrucciones : ['Preséntate con el encargado en el punto de encuentro.']).map((p, i) => `
      <li class="flex items-start gap-space-sm bg-surface-container-lowest p-space-sm rounded-lg">
        <span class="w-6 h-6 rounded-full bg-primary-container text-on-primary font-label-md text-label-md flex items-center justify-center shrink-0 mt-0.5 font-bold">${i + 1}</span>
        <div class="flex flex-col"><p class="text-on-surface-variant">${esc(p)}</p></div>
      </li>`).join('') + (a.requisitos ? `
      <li class="flex items-start gap-space-sm bg-surface-container-lowest p-space-sm rounded-lg">
        <span class="material-symbols-outlined text-secondary shrink-0">checklist</span>
        <div class="flex flex-col"><span class="font-label-md text-label-md text-primary font-bold">Lleva contigo</span>
        <p class="text-on-surface-variant">${esc(a.requisitos)}</p></div>
      </li>` : '');

    iniciarCronometro(a);

    // Antes de llegar: botón "Marcar mi llegada". Ya en terreno: "Registrar salida" con la bitácora
    turnoActual = a;
    const botonSalida = document.getElementById('checkout-btn');
    if (botonSalida) {
      const puedeLlegar = Date.now() >= aFecha(a.horario_inicio).getTime() - 2 * 3600000;
      const bloqueado = !a.hora_ingreso && !puedeLlegar;
      botonSalida.disabled = bloqueado;
      botonSalida.classList.toggle('opacity-50', bloqueado);
      document.getElementById('texto-salida').textContent = a.hora_ingreso
        ? 'Registrar salida'
        : puedeLlegar ? 'Marcar mi llegada' : 'Podrás marcar tu llegada 2 horas antes del inicio';
      ['volunteer-notes', 'cert-check'].forEach((id) => {
        const campo = document.getElementById(id);
        const caja = campo && (campo.closest('label') || campo.parentElement);
        if (caja) caja.classList.toggle('hidden', !a.hora_ingreso);
      });
    }
  }

  // Carga los datos del voluntario
  async function cargar() {
    let datos;
    try {
      datos = await api('/api/voluntario/panel');
    } catch (error) {
      filaVacia(tablaPostulaciones, 5, error.message);
      filaVacia(tablaHistorial, 6, error.message);
      return;
    }
    const { perfil, estadisticas, activa, postulaciones, historial, advertencias = [] } = datos;
    mostrarAdvertencias(advertencias);
    const enRevision = postulaciones.filter((p) => p.estado === 'pendiente').length;

    rellenar(document, {
      id_credencial: 'RUT: ' + perfil.rut,
      nombre: `${perfil.nombres} ${perfil.apellido_paterno}`,
      habilidades_texto: perfil.habilidades.length ? '· ' + perfil.habilidades.map((h) => h.nombre).join(' / ') : '· Sin habilidades registradas',
      comuna: perfil.comuna,
      horas: estadisticas.horas.toFixed(2),
      emergencias: estadisticas.emergencias,
      emergencias_texto: estadisticas.emergencias === 1 ? 'emergencia apoyada' : 'emergencias apoyadas',
      ultima_emergencia: historial.length ? historial[0].emergencia : 'Aún no registras turnos',
      postulaciones_activas: estadisticas.pendientes + (activa ? 1 : 0),
      postulaciones_detalle: `${activa ? 1 : 0} turno aceptado · ${enRevision} en revisión`,
      total_postulaciones: `${postulaciones.length} ${postulaciones.length === 1 ? 'registro' : 'registros'}`,
      total_horas: estadisticas.horas.toFixed(2) + ' hrs'
    });

    mostrarActiva(activa);

    if (postulaciones.length) tablaPostulaciones.innerHTML = postulaciones.map(filaPostulacion).join('');
    else filaVacia(tablaPostulaciones, 5, 'Todavía no postulas a ninguna emergencia.');

    if (historial.length) tablaHistorial.innerHTML = historial.map(filaHistorial).join('');
    else filaVacia(tablaHistorial, 6, 'Aún no tienes turnos finalizados.');
  }

  // Marca la llegada a una tarea aceptada
  async function marcarLlegada(idPostulacion, boton) {
    if (boton) boton.disabled = true;
    try {
      const resultado = await enviar(`/api/voluntario/postulaciones/${idPostulacion}/llegada`);
      alert(resultado.advertencia ? `${resultado.mensaje}\n\n${resultado.advertencia}` : resultado.mensaje);
    } catch (error) {
      alert(error.message);
    }
    location.reload();
  }

  // Cancela una postulación (pide confirmación primero)
  tablaPostulaciones.addEventListener('click', async (ev) => {
    const llegada = ev.target.closest('[data-llegada]');
    if (llegada) return marcarLlegada(llegada.getAttribute('data-llegada'), llegada);
    const boton = ev.target.closest('[data-cancelar]');
    if (!boton) return;
    if (!confirm('¿Seguro que quieres cancelar esta postulación?')) return;
    boton.disabled = true;
    try {
      await enviar(`/api/voluntario/postulaciones/${boton.getAttribute('data-cancelar')}/cancelar`);
      await cargar();
    } catch (error) {
      alert(error.message);
      boton.disabled = false;
    }
  });

  const formSalida = document.getElementById('checkout-form');
  const botonSalida = document.getElementById('checkout-btn');
  const textoSalida = document.getElementById('texto-salida');
  const errorSalida = document.getElementById('error-salida');

  // Muestra un error en el formulario de salida
  function mostrarErrorSalida(texto) {
    errorSalida.textContent = texto || '';
    errorSalida.classList.toggle('hidden', !texto);
  }

  // El voluntario registra su salida y se calculan sus horas
  async function registrarSalida(ev) {
    ev.preventDefault();
    if (turnoActual && !turnoActual.hora_ingreso) return marcarLlegada(turnoActual.id_postulacion, botonSalida);
    const observaciones = document.getElementById('volunteer-notes').value.trim();
    if (observaciones.length < 5) return mostrarErrorSalida('Escribe en la bitácora lo que hiciste en el turno.');
    if (!document.getElementById('cert-check').checked) return mostrarErrorSalida('Marca la casilla para confirmar que terminaste tu turno.');
    mostrarErrorSalida('');
    botonSalida.disabled = true;
    try {
      const resultado = await enviar(`/api/voluntario/postulaciones/${turnoActual.id_postulacion}/salida`, { observaciones });
      alert(resultado.mensaje);
      location.reload();
    } catch (error) {
      mostrarErrorSalida(error.message);
      botonSalida.disabled = false;
    }
  }

  if (formSalida) formSalida.addEventListener('submit', registrarSalida);

  cargar();
})();
