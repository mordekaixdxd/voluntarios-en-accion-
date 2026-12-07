// Página del perfil del voluntario
(function () {
  const { api, esc, rellenar, fecha, aFecha } = VA;

  const ACTIVO = 'bg-primary text-on-primary shadow-sm';
  const INACTIVO = 'bg-surface-container text-on-surface hover:bg-surface-variant';

  // Calcula la edad con la fecha de nacimiento
  function edad(nacimiento) {
    const n = aFecha(nacimiento);
    const hoy = new Date();
    let anios = hoy.getFullYear() - n.getFullYear();
    if (hoy < new Date(hoy.getFullYear(), n.getMonth(), n.getDate())) anios--;
    return anios;
  }

  // Arma la etiqueta de cada habilidad
  function chip(h, marcada) {
    return `
      <button aria-pressed="${marcada}" type="button" data-id-habilidad="${h.id}" title="${esc(h.descripcion)}"
              class="skill-chip px-space-md py-1.5 rounded-full font-label-md text-label-md flex items-center gap-1.5 transition-all ${marcada ? ACTIVO : INACTIVO}">
        <span class="material-symbols-outlined text-[16px] ${marcada ? '' : 'hidden'}">check</span>
        <span>${esc(h.nombre)}</span>
      </button>`;
  }

  // Carga los datos del voluntario en el perfil
  async function cargar() {
    let panel, cat;
    try {
      [panel, cat] = await Promise.all([api('/api/voluntario/panel'), api('/api/catalogos')]);
    } catch (error) {
      VA.poner(document.querySelector('[data-campo="nombre_completo"]'), error.message);
      return;
    }
    const p = panel.perfil;
    const nombre = `${p.nombres} ${p.apellido_paterno} ${p.apellido_materno}`;
    const misHabilidades = p.habilidades.map((h) => h.nombre);

    rellenar(document, {
      titulo_registro: 'Perfil de voluntario · Voluntarios en Acción',
      miembro_desde: 'Miembro desde: ' + fecha(p.fecha_creacion),
      id_texto: p.correo,
      nombre_completo: nombre,
      habilidades_texto: misHabilidades.length ? misHabilidades.join(' / ') : 'Sin habilidades registradas',
      rut: p.rut,
      nacimiento: `${fecha(p.fecha_nacimiento)} (${edad(p.fecha_nacimiento)} años)`,
      comuna_texto: `${p.comuna}, Región Metropolitana`,
      total_documentos: `${p.habilidades.length} habilidades`
    });

    // Pone un valor en un campo del formulario
    const valor = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    valor('perfil-rut', p.rut);
    valor('perfil-nacimiento', `${fecha(p.fecha_nacimiento)} (${edad(p.fecha_nacimiento)} años)`);
    valor('input-phone', p.telefono);
    valor('input-allergies', p.ficha && p.ficha.alergias);

    const contacto = /^(.*?)\s*\((.*)\)\s*$/.exec(p.contacto_emergencia || '');
    valor('input-contact-name', contacto ? contacto[1] : p.contacto_emergencia);
    valor('input-contact-rel', contacto ? contacto[2] : '');
    valor('input-contact-phone', p.telefono_emergencia);

    const comuna = document.querySelector('[data-catalogo="comunas"]');
    comuna.innerHTML = cat.comunas.map((c) => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('');
    const actual = cat.comunas.find((c) => c.nombre === p.comuna);
    if (actual) comuna.value = String(actual.id);

    const habilidades = document.getElementById('skills-container');
    habilidades.innerHTML = cat.habilidades.map((h) => chip(h, misHabilidades.includes(h.nombre))).join('');
    habilidades.addEventListener('click', (e) => {
      const b = e.target.closest('.skill-chip');
      if (!b) return;
      const marcar = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(marcar));
      b.className = b.className.replace(marcar ? INACTIVO : ACTIVO, marcar ? ACTIVO : INACTIVO);
      b.querySelector('.material-symbols-outlined').classList.toggle('hidden', !marcar);
    });

    const dias = (p.dias_disponibles || '').split(',');
    document.querySelectorAll('input[data-day]').forEach((inp) => { inp.checked = dias.includes(inp.value); });

    const limitaciones = ((p.ficha && p.ficha.limitaciones) || '').split(',');
    document.querySelectorAll('input[data-limitacion]').forEach((inp) => { inp.checked = limitaciones.includes(inp.value); });
  }

  cargar();
})();
