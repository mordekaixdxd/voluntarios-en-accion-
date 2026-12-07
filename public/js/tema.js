// Aplica el modo oscuro guardado ANTES de que se dibuje la página (así no parpadea en blanco)
(function () {
  var guardado = null;
  try { guardado = localStorage.getItem('va_tema'); } catch (e) {}
  var prefiereOscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (guardado === 'oscuro' || (!guardado && prefiereOscuro)) {
    document.documentElement.classList.add('oscuro');
  }
})();
