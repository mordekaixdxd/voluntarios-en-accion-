// Página de gestión de una emergencia (para la organización)
(function () {
  const { api, esc, rellenar, gravedad, estadoPostulacion, porcentaje, fecha, fechaHora, hora, rango, hace, parametro, mensaje, iconoHabilidad } = VA;

  const listaPostulantes = document.getElementById('lista-postulantes');
  const tablaAceptados = document.getElementById('tabla-aceptados');
  const listaTareas = document.getElementById('lista-tareas-gestion');
  const tablaHoras = document.getElementById('tabla-horas');

  const ESTADO_EMERGENCIA = { activa: 'Activa', borrador: 'Borrador', revision: 'En revisión', cerrada: 'Cerrada' };
  const LIMITACIONES = { humo: 'humo', altura: 'altura', esfuerzo_fisico: 'esfuerzo físico', de_pie_prolongado: 'estar de pie mucho rato' };
  let datos = null;

  // Saca las iniciales de un nombre
  const iniciales = (n) => n.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  // Muestra una fila de "no hay datos" en una tabla
  const vacia = (tbody, cols, texto) => {
    tbody.innerHTML = `<tr><td class="py-3.5 px-space-md text-center text-on-surface-variant" colspan="${cols}">${esc(texto)}</td></tr>`;
  };

  // Tarjeta de cada voluntario que postuló
  function tarjetaPostulante(p) {
    const est = estadoPostulacion(p.estado);
    const habilidades = p.habilidades.map((h) => `
      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container text-primary font-label-sm text-label-sm">
        <span class="material-symbols-outlined text-[14px] text-secondary">${iconoHabilidad(h)}</span>${esc(h)}</span>`).join('');
    const respuestas = p.respuestas.map((r) => `
      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container-low text-on-surface font-label-sm text-label-sm">
        <span class="material-symbols-outlined text-[14px] text-secondary">quiz</span>${esc(r.pregunta)} <strong>${esc(r.respuesta)}</strong></span>`).join('');
    const acciones = p.estado === 'pendiente'
      ? `<button class="px-space-md py-2 rounded bg-surface-container-high text-on-surface hover:bg-surface-variant font-label-lg text-label-lg transition-colors"
                 type="button" data-rechazar="${p.id}">Rechazar...</button>
         <button class="flex items-center gap-1.5 px-space-md py-2 rounded bg-primary text-on-primary hover:bg-primary-container font-label-lg text-label-lg shadow-sm transition-colors"
                 type="button" data-aceptar="${p.id}">
           <span class="material-symbols-outlined text-[18px]">verified</span><span>Aceptar</span></button>`
      : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded ${est.clases} font-label-md text-label-md font-bold">
           <span class="material-symbols-outlined text-[16px]">${est.icono}</span>${est.etiqueta}</span>`;
    return `
      <div class="bg-surface-container-lowest rounded shadow-sm p-space-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-space-md transition-all ${p.estado === 'pendiente' ? '' : 'opacity-80'}">
        <div class="flex items-start gap-space-md">
          <div class="w-14 h-14 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-bold text-title-md shrink-0 mt-1">${esc(iniciales(p.nombre))}</div>
          <div class="flex flex-col gap-1">
            <div class="flex flex-wrap items-center gap-space-xs">
              <span class="font-headline-sm text-headline-sm text-primary">${esc(p.nombre)}</span>
              <span class="font-label-sm text-label-sm text-on-surface-variant bg-surface-container px-2 py-0.5 rounded">${esc(p.edad)} años</span>
              <span class="font-label-sm text-label-sm text-secondary bg-secondary-fixed/50 px-2 py-0.5 rounded">Comuna: ${esc(p.comuna)}</span>
              <span class="font-label-sm text-label-sm text-on-surface-variant">${p.puede_trasladarse ? 'Puede trasladarse' : 'No puede trasladarse'}</span>
            </div>
            <div class="flex flex-wrap items-center gap-space-sm text-body-md font-body-md text-on-surface mt-1">
              <span class="font-medium text-primary">Tarea postulada:</span>
              <span class="bg-surface-container-low px-2 py-0.5 rounded text-on-surface font-semibold">${esc(p.tarea)}</span>
              <span class="text-outline-variant">•</span>
              <span class="text-on-surface-variant">${esc(hace(p.fecha_postulacion))}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2 mt-1">${habilidades || '<span class="text-on-surface-variant text-label-sm">Sin habilidades registradas</span>'}</div>
            ${respuestas ? `<div class="flex flex-wrap items-center gap-2 mt-1">${respuestas}</div>` : ''}
            ${p.motivo_rechazo ? `<span class="text-label-sm text-error">Motivo: ${esc(p.motivo_rechazo)}</span>` : ''}
          </div>
        </div>
        <div class="flex items-center gap-space-xs w-full lg:w-auto justify-end shrink-0 pt-space-xs lg:pt-0">${acciones}</div>
      </div>`;
  }

  // Asistencia: la llegada y la salida las marca el voluntario; aquí se ve el estado (y se puede cerrar el turno si lo olvidó)
  function botonesAsistencia(p) {
    const insignia = 'inline-flex items-center gap-1 px-2 py-0.5 rounded font-label-sm text-label-sm font-semibold';
    const boton = 'inline-flex items-center gap-1 px-3 py-1.5 rounded font-label-md text-label-md font-semibold transition-colors';
    if (p.hora_salida) {
      return `<span class="${insignia} bg-surface-container-high text-primary">Turno terminado (${esc(Number(p.horas).toFixed(2))} h)</span>`;
    }
    if (p.hora_ingreso) {
      return `<div class="flex flex-col items-end gap-1">
                <span class="${insignia} bg-secondary-container text-on-secondary-container">En terreno desde ${esc(hora(p.hora_ingreso))}</span>
                <button type="button" class="${boton} bg-surface-container-high text-primary hover:bg-surface-variant" data-salida="${p.id}">
                  <span class="material-symbols-outlined text-[16px]">logout</span>Cerrar turno</button>
              </div>`;
    }
    return `<span class="${insignia} bg-surface-container-high text-on-surface-variant">Aún no marca su llegada</span>`;
  }

  // Fila de cada voluntario aceptado
  function filaAceptado(p) {
    const salud = [
      p.grupo_sanguineo ? 'Grupo ' + p.grupo_sanguineo : null,
      p.alergias ? 'Alergias: ' + p.alergias : null,
      p.limitaciones ? 'Evitar: ' + p.limitaciones.split(',').map((l) => LIMITACIONES[l] || l).join(', ') : null
    ].filter(Boolean).join(' · ') || 'Sin datos';
    const asistencia = botonesAsistencia(p);
    return `
      <tr class="hover:bg-surface-container-low/50 transition-colors">
        <td class="py-3.5 px-space-md">
          <div class="flex items-center gap-space-xs">
            <div class="w-8 h-8 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center font-bold text-[12px]">${esc(iniciales(p.nombre))}</div>
            <div><div class="font-semibold text-primary">${esc(p.nombre)}</div><div class="text-[12px] text-on-surface-variant">${esc(p.tarea)}</div></div>
          </div>
        </td>
        <td class="py-3.5 px-space-md font-mono text-[13px]">
          <a class="text-primary hover:underline flex items-center gap-1" href="tel:${esc(p.telefono)}">
            <span class="material-symbols-outlined text-[16px] text-secondary">phone</span>${esc(p.telefono)}</a>
        </td>
        <td class="py-3.5 px-space-md">
          <div class="flex flex-col text-[13px]">
            <span class="font-medium text-on-surface">${esc(p.contacto_emergencia)}</span>
            <a class="text-secondary hover:underline flex items-center gap-1 font-mono text-[12px]" href="tel:${esc(p.telefono_emergencia)}">
              <span class="material-symbols-outlined text-[14px]">phone_in_talk</span>${esc(p.telefono_emergencia)}</a>
          </div>
        </td>
        <td class="py-3.5 px-space-md text-[13px] text-on-surface-variant">${esc(salud)}</td>
        <td class="py-3.5 px-space-md text-right">${asistencia}</td>
      </tr>`;
  }

  // Tarjeta de cada tarea con sus cupos
  function tarjetaTarea(t) {
    const pct = porcentaje(t.ocupados, t.cupos);
    return `
      <div class="bg-surface-container-lowest p-space-md rounded shadow-sm flex flex-col justify-between gap-space-md">
        <div class="flex flex-col gap-2">
          <div class="flex justify-between items-start">
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-high text-primary font-label-sm text-label-sm font-bold">${esc(fecha(t.horario_inicio))}</span>
            ${t.pendientes ? `<span class="font-label-sm text-label-sm text-error font-bold">${t.pendientes} por revisar</span>` : ''}
          </div>
          <h3 class="font-headline-sm text-headline-sm text-primary">${esc(t.titulo)}</h3>
          <div class="flex items-center gap-2 mt-1 text-[13px] text-on-surface">
            <span class="material-symbols-outlined text-[18px] text-secondary">schedule</span>
            <span>${esc(hora(t.horario_inicio))} - ${esc(hora(t.horario_termino))} hrs</span>
          </div>
        </div>
        <div class="bg-surface-container-low p-space-sm rounded flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="font-label-md text-label-md text-on-surface-variant">Cupos tomados</span>
            <span class="font-headline-sm text-headline-sm text-primary font-bold">${t.ocupados} / ${t.cupos}</span>
          </div>
          <div class="w-full bg-surface-variant h-2 rounded-full overflow-hidden"><div class="bg-secondary h-full rounded-full" style="width: ${pct}%"></div></div>
        </div>
      </div>`;
  }

  // Fila de horas trabajadas de cada voluntario
  function filaHoras(p) {
    const enCurso = p.hora_ingreso && !p.hora_salida;
    const estado = enCurso
      ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-container-high text-primary font-label-sm text-label-sm font-bold">
           <span class="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>En terreno ahora</span>`
      : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container text-on-surface-variant font-label-sm text-label-sm font-semibold">
           <span class="material-symbols-outlined text-[14px]">done_all</span>Turno concluido</span>`;
    return `
      <tr class="hover:bg-surface-container-low/50 transition-colors">
        <td class="py-3.5 px-space-md font-medium text-primary">${esc(p.nombre)}<span class="block text-[11px] text-on-surface-variant font-mono">${esc(p.rut)}</span></td>
        <td class="py-3.5 px-space-md text-on-surface-variant">${esc(p.tarea)}</td>
        <td class="py-3.5 px-space-md">${esc(fecha(p.hora_ingreso))}</td>
        <td class="py-3.5 px-space-md font-mono text-[13px]">${esc(hora(p.hora_ingreso))} hrs</td>
        <td class="py-3.5 px-space-md font-mono text-[13px] ${enCurso ? 'text-outline' : ''}">${enCurso ? '--:--' : esc(hora(p.hora_salida)) + ' hrs'}</td>
        <td class="py-3.5 px-space-md font-semibold text-primary font-mono">${enCurso ? 'En curso' : esc(p.horas.toFixed(1)) + ' hrs'}</td>
        <td class="py-3.5 px-space-md text-right">${estado}</td>
      </tr>`;
  }

  // Excel ejecuta como fórmula lo que empieza con = + - @ ; se antepone ' para que sea solo texto
  function celdaCSV(valor) {
    let texto = String(valor);
    if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto;
    return `"${texto.replace(/"/g, '""')}"`;
  }

  // Descarga la asistencia en un archivo para Excel
  // Función para cerrar la convocatoria (botón "Confirmar y Cerrar Convocatoria")
  window.confirmarCierre = async function () {
    const modal = document.getElementById('modal-cerrar-emergencia');
    try {
      const respuesta = await VA.enviar(`/api/organizacion/emergencias/${encodeURIComponent(datos.emergencia.id)}/cerrar`, {});
      if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
      alert(respuesta.mensaje);
      location.reload();
    } catch (error) {
      alert(error.message);
    }
  };

  window.descargarCSV = function () {
    if (!datos) return;
    const filas = datos.postulaciones.filter((p) => p.hora_ingreso);
    const csv = ['RUT;Nombre;Tarea;Ingreso;Salida;Horas']
      .concat(filas.map((p) => [p.rut, p.nombre, p.tarea, p.hora_ingreso, p.hora_salida || '', p.horas === null ? '' : p.horas]
        .map(celdaCSV).join(';')))
      .join('\n');
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    enlace.download = `asistencia_emergencia_${datos.emergencia.id}.csv`;
    enlace.click();
  };

  // Carga todos los datos de la emergencia
  async function cargar() {
    const id = parametro('id');
    if (!id || !/^\d+$/.test(id)) {
      mensaje(listaPostulantes, 'Falta el número de la emergencia. Vuelve al panel.', 'error');
      return;
    }
    try {
      datos = await api(`/api/organizacion/emergencias/${id}/gestion`);
    } catch (error) {
      mensaje(listaPostulantes, error.message, 'error');
      VA.poner(document.querySelector('[data-campo="titulo"]'), error.message);
      return;
    }
    const { emergencia: e, kpis, tareas, postulaciones } = datos;
    const aceptados = postulaciones.filter((p) => p.estado === 'aceptada');
    const conAsistencia = postulaciones.filter((p) => p.hora_ingreso);
    const horas = conAsistencia.reduce((s, p) => s + (p.horas || 0), 0);
    const pct = porcentaje(kpis.aceptados, kpis.cupos);
    document.title = 'Gestión: ' + e.titulo + ' · Voluntarios en Acción';

    rellenar(document, {
      organizacion: e.organizacion,
      id_texto: 'ID: ' + e.id,
      estado_texto: `${ESTADO_EMERGENCIA[e.estado]} · Gravedad ${gravedad(e.gravedad).etiqueta.toLowerCase()}`,
      publicado: 'Publicada ' + hace(e.fecha_publicacion).toLowerCase(),
      titulo: e.titulo,
      ubicacion: `${e.punto_encuentro} · ${e.comuna}`,
      fechas: rango(e.fecha_inicio, e.fecha_termino),
      kpi_aceptados: kpis.aceptados,
      kpi_cupos: '/ ' + kpis.cupos,
      kpi_libres: `${Math.max(0, kpis.cupos - kpis.aceptados)} cupos libres`,
      kpi_presentes: kpis.presentes,
      kpi_pendientes: kpis.pendientes,
      kpi_horas: horas.toFixed(1),
      kpi_horas_texto: 'Turnos terminados',
      tab_aceptados: kpis.aceptados,
      tab_tareas: `${tareas.length} ${tareas.length === 1 ? 'tarea' : 'tareas'}`,
      total_solicitudes: `${postulaciones.length} solicitudes`,
      capacidad: `${kpis.aceptados} / ${kpis.cupos} asignados`,
      capacidad_pct: pct + '%',
      capacidad_texto: 'Ocupación',
      titulo_aceptados: `Voluntarios aceptados (${aceptados.length})`,
      texto_aceptados: 'Datos de contacto y salud visibles solo para voluntarios aceptados (Ley 19.628).',
      texto_tareas: `Encargado/a en terreno: ${e.encargado}`,
      texto_horas: 'Horas calculadas desde el ingreso y la salida registrados en cada turno.'
    });
    const barra = document.getElementById('barra-capacidad');
    if (barra) barra.style.width = pct + '%';
    const cerrar = document.getElementById('btn-open-modal');
    if (cerrar && !e.puedo_cerrar) cerrar.classList.add('hidden');
    const tituloCierre = document.getElementById('cierre-titulo');
    if (tituloCierre) tituloCierre.textContent = '"' + e.titulo + '"';

    // Borrador: el Jefe la envía a revisión. En revisión: el encargado la aprueba o la devuelve.
    if (cerrar && !document.getElementById('acciones-revision')) {
      const acciones = [];
      if (e.estado === 'borrador') acciones.push(['send', 'Enviar a revisión', 'enviar-revision', null]);
      if (e.estado === 'revision' && e.soy_encargado) {
        acciones.push(['undo', 'Devolver', 'devolver', '¿Qué tiene que corregir el Jefe?']);
        acciones.push(['task_alt', 'Aprobar y publicar', 'aprobar', null]);
      }
      const caja = document.createElement('div');
      caja.id = 'acciones-revision';
      caja.className = 'flex gap-space-xs';
      acciones.forEach(([icono, texto, ruta, pregunta]) => {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'inline-flex items-center gap-1.5 px-space-md py-2 rounded-lg font-label-lg text-label-lg shadow-sm ' +
          (ruta === 'devolver' ? 'bg-surface-container-high text-on-surface' : 'bg-secondary text-on-secondary');
        boton.innerHTML = `<span class="material-symbols-outlined text-[18px]">${icono}</span>${texto}`;
        boton.addEventListener('click', async () => {
          let datos = {};
          if (pregunta) {
            const comentario = window.prompt(pregunta);
            if (comentario === null) return;
            datos = { comentario };
          }
          boton.disabled = true;
          try {
            const resultado = await VA.enviar(`/api/organizacion/emergencias/${e.id}/${ruta}`, datos);
            window.alert(resultado.mensaje);
            location.reload();
          } catch (error) {
            boton.disabled = false;
            window.alert(error.message);
          }
        });
        caja.appendChild(boton);
      });
      if (e.observacion_revision && e.estado === 'borrador') {
        const nota = document.createElement('span');
        nota.className = 'self-center text-sm text-error';
        nota.textContent = 'Devuelta: ' + e.observacion_revision;
        caja.prepend(nota);
      }
      if (acciones.length || e.observacion_revision) cerrar.parentElement.insertBefore(caja, cerrar);
    }

    listaPostulantes.innerHTML = postulaciones.length
      ? postulaciones.map(tarjetaPostulante).join('')
      : '<p class="text-on-surface-variant py-space-md">Todavía no hay postulaciones.</p>';

    if (aceptados.length) tablaAceptados.innerHTML = aceptados.map(filaAceptado).join('');
    else vacia(tablaAceptados, 5, 'Aún no hay voluntarios aceptados.');

    listaTareas.innerHTML = tareas.length ? tareas.map(tarjetaTarea).join('') : '<p class="text-on-surface-variant">Sin tareas.</p>';

    if (conAsistencia.length) tablaHoras.innerHTML = conAsistencia.map(filaHoras).join('');
    else vacia(tablaHoras, 7, 'Todavía no hay registros de asistencia.');
  }

  window.recargarGestion = cargar;
  cargar();
})();
