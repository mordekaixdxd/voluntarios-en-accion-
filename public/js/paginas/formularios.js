// Llena las listas desplegables de los formularios (comunas, habilidades, equipo)
(function () {
  const { api, esc, rellenar, iconoHabilidad } = VA;

  // Llena una lista desplegable con opciones
  function llenarSelect(select, lista, textoVacio) {
    select.innerHTML = '';
    select.add(new Option(textoVacio, ''));
    lista.forEach((x) => select.add(new Option(x.nombre, x.id)));
  }

  // Carga comunas, habilidades y tipos de emergencia
  async function catalogos() {
    let c;
    try {
      c = await api('/api/catalogos');
    } catch (error) {
      document.querySelectorAll('[data-catalogo] option').forEach((o) => { o.textContent = 'Error: ' + error.message; });
      return;
    }

    document.querySelectorAll('[data-catalogo="comunas"]').forEach((s) => llenarSelect(s, c.comunas, 'Selecciona tu comuna'));
    document.querySelectorAll('[data-catalogo="clasificaciones"]').forEach((s) => llenarSelect(s, c.clasificaciones, 'Selecciona el tipo de emergencia'));

    const chips = document.querySelector('[data-catalogo="habilidades"]');
    if (chips) {
      chips.innerHTML = c.habilidades.map((h) => `
        <button aria-pressed="false" type="button" onclick="marcarHabilidad(this)" data-id-habilidad="${h.id}" title="${esc(h.descripcion)}"
                class="skill-chip px-3.5 py-2 rounded-lg bg-surface-container-high text-on-surface-variant font-label-md text-label-md flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[18px]">${iconoHabilidad(h.nombre)}</span>
          <span>${esc(h.nombre)}${h.requiere_certificacion ? ' *' : ''}</span>
        </button>`).join('');
    }
  }

  // Carga las personas del equipo de la organización
  async function equipo() {
    const select = document.getElementById('selectEncargado');
    if (!select) return;
    let datos;
    try {
      datos = await api('/api/organizacion/equipo');
    } catch (error) {
      select.innerHTML = `<option value="">${esc(error.message)}</option>`;
      return;
    }
    // Solo un Administrador puede ser encargado (es quien revisa, publica y recibe los avisos)
    const posibles = datos.equipo.filter((p) => p.cargo === 'Administrador');
    select.innerHTML = posibles.length
      ? '<option value="">Elige al Administrador que revisará y estará a cargo</option>' +
        posibles.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('')
      : '<option value="">Primero crea un Administrador en la página Equipo</option>';
    if (posibles.length === 1) select.value = String(posibles[0].id);

    // Muestra u oculta la parte que depende de lo elegido
    const mostrar = () => {
      const p = datos.equipo.find((x) => String(x.id) === select.value);
      if (!p) return;
      rellenar(document, {
        encargado: p.nombre,
        cargo_encargado: `${p.cargo} · ${p.correo}`,
        telefono_encargado: p.telefono,
        iniciales_encargado: p.nombre.split(' ').slice(0, 2).map((x) => x[0]).join('').toUpperCase()
      });
    };
    select.addEventListener('change', mostrar);
    mostrar();
  }

  ['form-registro-voluntario', 'form-registro-organizacion', 'emergencyPublishForm'].forEach((id) => {
    const form = document.getElementById(id);
    if (form) form.addEventListener('submit', (e) => e.preventDefault());
  });

  catalogos();
  equipo();
})();
