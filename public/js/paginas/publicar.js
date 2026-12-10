// PublicarEmergencia.html: arma las tareas, elige la gravedad y envía a POST /api/organizacion/emergencias
// formularios.js ya llena las comunas, los tipos de emergencia y el encargado.
(function () {
  const { api, esc, rellenar } = VA;

  const formulario = document.getElementById('form-publicar');
  const listaTareas = document.getElementById('lista-tareas');
  const totalCupos = document.getElementById('total-cupos');
  const botonPublicar = document.getElementById('btn-publicar');
  const botonBorrador = document.getElementById('btn-guardar-borrador');

  let habilidades = [];
  let organizacionVerificada = true;

  // ---------- fechas para los campos datetime-local (AAAA-MM-DDTHH:MM) ----------
  function fechaLocal(fecha) {
    // Agrega un 0 adelante (ej: 5 -> 05)
    const dos = (n) => String(n).padStart(2, '0');
    return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
  }
  // Fecha de ahora más algunas horas
  function dentroDeHoras(horas) {
    const fecha = new Date(Date.now() + horas * 3600 * 1000);
    fecha.setMinutes(0, 0, 0);
    return fechaLocal(fecha);
  }

  // ---------- nivel de gravedad ----------
  const ESTILO_NIVEL = {
    critica: ['bg-error', 'text-on-error', 'shadow-sm'],
    alta: ['bg-[#e8590c]', 'text-white', 'shadow-sm'],
    media: ['bg-[#f57c00]', 'text-white', 'shadow-sm'],
    baja: ['bg-secondary', 'text-on-secondary', 'shadow-sm']
  };
  const ESTILO_APAGADO = ['bg-surface-container', 'text-on-surface-variant', 'hover:bg-surface-container-high'];

  // Marca el nivel de gravedad elegido
  function marcarNivel(nivel) {
    document.querySelectorAll('.nivel-gravedad').forEach((etiqueta) => {
      const elegido = etiqueta.dataset.nivel === nivel;
      etiqueta.querySelector('input').checked = elegido;
      Object.values(ESTILO_NIVEL).flat().forEach((clase) => etiqueta.classList.remove(clase));
      ESTILO_APAGADO.forEach((clase) => etiqueta.classList.toggle(clase, !elegido));
      if (elegido) ESTILO_NIVEL[nivel].forEach((clase) => etiqueta.classList.add(clase));
    });
    const aviso = document.getElementById('aviso-publicacion');
    if (aviso) {
      aviso.textContent = nivel === 'critica'
        ? 'Es CRÍTICA: cuando el encargado la apruebe, se enviará un correo a todos los voluntarios.'
        : 'Pasará a revisión: se publica cuando el encargado elegido la apruebe.';
    }
  }

  // Dice qué nivel de gravedad se eligió
  function nivelElegido() {
    const marcado = document.querySelector('input[name="urgencia"]:checked');
    return marcado ? marcado.value : '';
  }

  // ---------- tareas ----------
  function opcionesHabilidad(seleccionada) {
    return '<option value="">Elige una habilidad</option>' + habilidades
      .map((h) => `<option value="${h.id}" ${String(h.id) === String(seleccionada) ? 'selected' : ''}>${esc(h.nombre)}</option>`)
      .join('');
  }

  // Agrega una tarea nueva al formulario
  function agregarTarea() {
    const numero = listaTareas.querySelectorAll('.tarea').length + 1;
    const inicio = document.getElementById('fechaInicio').value || dentroDeHoras(2);
    const termino = document.getElementById('fechaTermino').value || dentroDeHoras(26);
    const tarjeta = document.createElement('article');
    tarjeta.className = 'tarea bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col';
    tarjeta.innerHTML = `
      <div class="h-1.5 w-full bg-primary"></div>
      <div class="p-space-lg flex flex-col gap-space-md">
        <div class="flex items-center justify-between gap-space-sm">
          <h3 class="titulo-tarjeta font-headline-sm text-headline-sm text-primary">Tarea ${numero}</h3>
          <button type="button" class="quitar-tarea text-outline hover:text-error p-1 rounded" aria-label="Quitar tarea">
            <span class="material-symbols-outlined text-[22px]">delete</span>
          </button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-12 gap-space-md">
          <label class="md:col-span-8 flex flex-col gap-space-xs font-label-md text-label-md text-on-surface">Nombre de la tarea *
            <input class="t-titulo h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md" maxlength="100" placeholder="Ej: Puesto de primeros auxilios"/>
          </label>
          <label class="md:col-span-4 flex flex-col gap-space-xs font-label-md text-label-md text-on-surface">Cupos *
            <input class="t-cupos h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md" type="number" min="1" max="500" value="5"/>
          </label>
          <label class="md:col-span-12 flex flex-col gap-space-xs font-label-md text-label-md text-on-surface">Qué harán los voluntarios *
            <input class="t-descripcion h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md" maxlength="500" placeholder="Ej: Atención básica de heridas e hidratación"/>
          </label>
          <label class="md:col-span-6 flex flex-col gap-space-xs font-label-md text-label-md text-on-surface">Inicio del turno *
            <input class="t-inicio h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md" type="datetime-local" value="${inicio}"/>
          </label>
          <label class="md:col-span-6 flex flex-col gap-space-xs font-label-md text-label-md text-on-surface">Término del turno *
            <input class="t-termino h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md" type="datetime-local" value="${termino}"/>
          </label>
          <label class="md:col-span-8 flex flex-col gap-space-xs font-label-md text-label-md text-on-surface">Habilidad que se necesita *
            <select class="t-habilidad h-11 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-md">${opcionesHabilidad()}</select>
          </label>
          <label class="md:col-span-4 flex items-center gap-space-xs font-label-md text-label-md text-on-surface md:pt-6">
            <input class="t-obligatoria w-5 h-5 accent-primary" type="checkbox"/> Habilidad obligatoria
          </label>
          <label class="md:col-span-12 flex flex-col gap-space-xs font-label-md text-label-md text-on-surface">Instrucciones (un paso por línea) *
            <textarea class="t-instrucciones px-space-md py-space-sm rounded-lg bg-surface-container-low text-on-surface font-body-md" rows="3" maxlength="500" placeholder="Presentarse 15 minutos antes&#10;Retirar equipo de protección"></textarea>
          </label>
        </div>
      </div>`;
    listaTareas.appendChild(tarjeta);
    numerarTareas();
  }

  // Vuelve a numerar las tareas (Tarea 1, Tarea 2...)
  function numerarTareas() {
    const tarjetas = listaTareas.querySelectorAll('.tarea');
    tarjetas.forEach((tarjeta, i) => { tarjeta.querySelector('.titulo-tarjeta').textContent = `Tarea ${i + 1}`; });
    let suma = 0;
    listaTareas.querySelectorAll('.t-cupos').forEach((campo) => { suma += Number(campo.value) || 0; });
    if (totalCupos) totalCupos.textContent = `${suma} voluntarios en ${tarjetas.length} ${tarjetas.length === 1 ? 'tarea' : 'tareas'}`;
  }

  // Lee los datos de todas las tareas
  function leerTareas() {
    return Array.from(listaTareas.querySelectorAll('.tarea')).map((tarjeta) => ({
      titulo: tarjeta.querySelector('.t-titulo').value.trim(),
      descripcion: tarjeta.querySelector('.t-descripcion').value.trim(),
      cupos: Number(tarjeta.querySelector('.t-cupos').value),
      horario_inicio: tarjeta.querySelector('.t-inicio').value,
      horario_termino: tarjeta.querySelector('.t-termino').value,
      id_habilidad: Number(tarjeta.querySelector('.t-habilidad').value),
      requisito_obligatorio: tarjeta.querySelector('.t-obligatoria').checked,
      instrucciones: tarjeta.querySelector('.t-instrucciones').value.trim()
    }));
  }

  // ---------- mensajes ----------
  function mostrarMensaje(texto, esError) {
    let caja = document.getElementById('mensaje-publicar');
    if (!caja) {
      caja = document.createElement('p');
      caja.id = 'mensaje-publicar';
      caja.setAttribute('role', 'alert');
      botonPublicar.closest('div').parentElement.insertBefore(caja, botonPublicar.closest('div'));
    }
    caja.textContent = texto;
    caja.className = 'w-full mb-space-sm font-label-md text-label-md rounded-lg px-space-md py-space-sm ' +
      (esError ? 'bg-error-container text-on-error-container' : 'bg-secondary-container text-on-secondary-container');
    caja.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---------- envío ----------
  async function guardar(estado) {
    const datos = {
      estado,
      titulo: document.getElementById('tituloConvocatoria').value.trim(),
      id_clasificacion_emergencia: Number(document.getElementById('tipoEmergencia').value),
      gravedad: nivelElegido(),
      id_comuna: Number(document.getElementById('selectComuna').value),
      punto_encuentro: document.getElementById('direccionMando').value.trim(),
      fecha_inicio: document.getElementById('fechaInicio').value,
      fecha_termino: document.getElementById('fechaTermino').value,
      descripcion: document.getElementById('descripcionEmergencia').value.trim(),
      id_encargado: Number(document.getElementById('selectEncargado').value),
      tareas: leerTareas(),
      preguntas: leerPreguntas()
    };
    const preguntaMala = datos.preguntas.find((q) => q.tipo === 'opcion' && q.opciones.split(',').filter((o) => o.trim()).length < 2);
    if (preguntaMala) return mostrarMensaje(`La pregunta "${preguntaMala.texto}" necesita al menos 2 opciones separadas por coma.`, true);

    if (!datos.gravedad) return mostrarMensaje('Elige el nivel de gravedad.', true);
    if (!datos.id_encargado) return mostrarMensaje('Elige al encargado que revisará la emergencia.', true);
    if (estado === 'revision' && !datos.tareas.length) return mostrarMensaje('Agrega al menos una tarea para enviarla a revisión.', true);
    if (estado === 'revision' && !organizacionVerificada) {
      return mostrarMensaje('Tu organización aún no está verificada: por ahora solo puedes guardar borradores.', true);
    }

    const boton = estado === 'revision' ? botonPublicar : botonBorrador;
    const textoOriginal = boton.innerHTML;
    botonPublicar.disabled = true;
    botonBorrador.disabled = true;
    boton.textContent = estado === 'revision' ? 'Enviando...' : 'Guardando...';

    try {
      const respuesta = await fetch('/api/organizacion/emergencias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
      });
      const resultado = await respuesta.json().catch(() => ({}));
      if (respuesta.status === 401) { location.href = 'InicioSesion.html'; return; }
      if (!respuesta.ok) throw new Error(resultado.error || 'No se pudo guardar');
      mostrarMensaje(resultado.mensaje + ' Te llevamos al panel...', false);
      setTimeout(() => { location.href = 'PanelOrganizacion.html'; }, 1800);
    } catch (error) {
      mostrarMensaje(error.message, true);
      botonPublicar.disabled = false;
      botonBorrador.disabled = false;
      boton.innerHTML = textoOriginal;
    }
  }

  // ---------- datos de la organización (encabezado) ----------
  async function cargarOrganizacion() {
    try {
      const panel = await api('/api/organizacion/panel');
      organizacionVerificada = panel.organizacion.estado_verificado === 'verificado';
      rellenar(document, {
        org_nombre: panel.organizacion.nombre,
        org_rut: 'RUT: ' + panel.organizacion.rut,
        estado_org: organizacionVerificada ? 'Organización verificada' : 'Verificación pendiente: solo borradores'
      });
      if (!panel.miembro.permisos.publicar) {
        mostrarMensaje('Tu cargo no permite publicar emergencias. Solo el Jefe de la organización puede crear emergencias.', true);
        botonPublicar.disabled = true;
        botonBorrador.disabled = true;
      }
    } catch (error) {
      mostrarMensaje(error.message, true);
    }
  }

  // Carga las habilidades para elegir en cada tarea
  async function cargarHabilidades() {
    try {
      const catalogos = await api('/api/catalogos');
      habilidades = catalogos.habilidades;
    } catch (error) {
      habilidades = [];
    }
    listaTareas.querySelectorAll('.t-habilidad').forEach((select) => { select.innerHTML = opcionesHabilidad(select.value); });
  }

  // ---------- eventos ----------
  document.querySelectorAll('.nivel-gravedad').forEach((etiqueta) => {
    etiqueta.addEventListener('click', () => marcarNivel(etiqueta.dataset.nivel));
  });
  document.getElementById('btn-agregar-tarea').addEventListener('click', agregarTarea);

  // ---------- Preguntas extra (se guardan en MongoDB) ----------
  const listaPreguntas = document.getElementById('lista-preguntas');
  const CLASE_CAMPO = 'rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface px-space-sm py-2';

  // Agrega una pregunta nueva al formulario
  function agregarPregunta() {
    if (listaPreguntas.children.length >= 10) return mostrarMensaje('Máximo 10 preguntas.', true);
    const fila = document.createElement('div');
    fila.className = 'pregunta-extra grid grid-cols-1 md:grid-cols-12 gap-space-sm items-center bg-surface-container-lowest p-space-sm rounded-lg shadow-sm';
    fila.innerHTML = `
      <input class="p-texto md:col-span-5 ${CLASE_CAMPO}" maxlength="150" placeholder="Ej: ¿Tienes zapatos de seguridad?">
      <select class="p-tipo md:col-span-2 ${CLASE_CAMPO}">
        <option value="si_no">Sí / No</option><option value="texto">Texto libre</option><option value="opcion">Elegir opción</option>
      </select>
      <input class="p-opciones md:col-span-3 ${CLASE_CAMPO}" maxlength="200" placeholder="Opciones separadas por coma (S, M, L)" disabled>
      <label class="md:col-span-1 flex items-center gap-1 text-sm"><input class="p-obligatoria" type="checkbox"> Oblig.</label>
      <button class="p-quitar md:col-span-1 text-error hover:underline text-sm" type="button">Quitar</button>`;
    fila.querySelector('.p-tipo').addEventListener('change', (ev) => {
      fila.querySelector('.p-opciones').disabled = ev.target.value !== 'opcion';
    });
    fila.querySelector('.p-quitar').addEventListener('click', () => fila.remove());
    listaPreguntas.appendChild(fila);
  }

  // Lee las preguntas escritas (las vacías se ignoran)
  function leerPreguntas() {
    return [...listaPreguntas.querySelectorAll('.pregunta-extra')].map((fila) => ({
      texto: fila.querySelector('.p-texto').value.trim(),
      tipo: fila.querySelector('.p-tipo').value,
      opciones: fila.querySelector('.p-opciones').value.trim(),
      obligatoria: fila.querySelector('.p-obligatoria').checked
    })).filter((pregunta) => pregunta.texto);
  }

  document.getElementById('btn-agregar-pregunta').addEventListener('click', agregarPregunta);
  listaTareas.addEventListener('click', (evento) => {
    const quitar = evento.target.closest('.quitar-tarea');
    if (!quitar) return;
    quitar.closest('.tarea').remove();
    numerarTareas();
  });
  listaTareas.addEventListener('input', numerarTareas);

  const descripcion = document.getElementById('descripcionEmergencia');
  const contador = document.getElementById('charCounter');
  descripcion.addEventListener('input', () => { contador.textContent = `${descripcion.value.length} / 500 caracteres`; });

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    guardar('revision');
  });
  botonBorrador.addEventListener('click', () => guardar('borrador'));

  // valores iniciales
  document.getElementById('fechaInicio').value = dentroDeHoras(2);
  document.getElementById('fechaTermino').value = dentroDeHoras(26);
  marcarNivel('alta');
  agregarTarea();
  cargarHabilidades();
  cargarOrganizacion();
})();
