// Aceptar o rechazar postulaciones en la página de Gestión (T08)
(function () {
  const modal = document.getElementById('modal-rechazar');
  const listaMotivos = document.getElementById('motivo-rechazo');
  let postulacionElegida = null;

  // Vuelve a cargar los datos de la página
  async function recargar() {
    if (window.recargarGestion) await window.recargarGestion();
    else location.reload();
  }

  // Acepta una postulación
  async function aceptarPostulacion(boton) {
    const id = boton.getAttribute('data-aceptar');
    if (!confirm('¿Aceptar a este voluntario en la tarea?')) return;
    boton.disabled = true;
    try {
      await VA.enviar(`/api/organizacion/postulaciones/${id}/aceptar`);
      await recargar();
    } catch (error) {
      alert(error.message);
      boton.disabled = false;
    }
  }

  // Abre la ventana para elegir el motivo del rechazo
  function abrirRechazo(boton) {
    postulacionElegida = boton.getAttribute('data-rechazar');
    const tarjeta = boton.closest('.justify-between');
    const nombre = tarjeta ? tarjeta.querySelector('.font-headline-sm') : null;
    document.getElementById('modal-rechazar-nombre').textContent = nombre ? nombre.textContent : 'Voluntario';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  // Cierra la ventana de rechazo
  function cerrarRechazo() {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    postulacionElegida = null;
  }

  // Envía el rechazo con el motivo elegido
  async function confirmarRechazo() {
    if (!postulacionElegida) return;
    const motivo = listaMotivos.options[listaMotivos.selectedIndex].text.trim();
    try {
      await VA.enviar(`/api/organizacion/postulaciones/${postulacionElegida}/rechazar`, { motivo });
      cerrarRechazo();
      await recargar();
    } catch (error) {
      alert(error.message);
    }
  }

  document.getElementById('btn-cerrar-rechazo').addEventListener('click', cerrarRechazo);
  document.getElementById('btn-confirmar-rechazo').addEventListener('click', confirmarRechazo);

  document.addEventListener('click', (ev) => {
    const aceptar = ev.target.closest('[data-aceptar]');
    if (aceptar) return aceptarPostulacion(aceptar);
    const rechazar = ev.target.closest('[data-rechazar]');
    if (rechazar) return abrirRechazo(rechazar);
  });
})();
