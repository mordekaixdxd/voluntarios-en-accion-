// Asistencia en la página de Gestión: cerrar el turno de un voluntario que olvidó marcar su salida
(function () {
  // Marca la salida de un voluntario y vuelve a cargar la página
  async function cerrarTurno(boton) {
    const id = boton.getAttribute('data-salida');
    if (!confirm('¿Cerrar el turno de este voluntario? Se calcularán sus horas hasta ahora.')) return;
    boton.disabled = true;
    try {
      await VA.enviar(`/api/organizacion/postulaciones/${id}/salida`);
      if (window.recargarGestion) await window.recargarGestion();
      else location.reload();
    } catch (error) {
      alert(error.message);
      boton.disabled = false;
    }
  }

  document.addEventListener('click', (ev) => {
    const salida = ev.target.closest('[data-salida]');
    if (salida) cerrarTurno(salida);
  });
})();
