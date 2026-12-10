// Página del equipo de la organización: lista de integrantes y formulario del Jefe para crear cuentas
(function () {
  const { api, enviar, esc, rellenar, mensaje, iconoHabilidad } = VA;

  const lista = document.getElementById('lista-equipo');
  const formulario = document.getElementById('form-equipo');
  const cajaHabilidades = document.getElementById('eq-habilidades');
  const cajaMensaje = document.getElementById('mensaje-equipo');
  const boton = document.getElementById('btn-crear-integrante');
  const elegidas = new Set();

  const COLOR_CARGO = {
    Jefe: 'bg-primary-container text-on-primary',
    Administrador: 'bg-secondary-container text-on-secondary-container',
    Trabajador: 'bg-surface-container-high text-on-surface-variant'
  };

  // Tarjeta de cada integrante del equipo
  function tarjetaIntegrante(p, yo) {
    const iniciales = p.nombre.split(' ').slice(0, 2).map((x) => x[0]).join('').toUpperCase();
    return `
      <div class="flex items-start gap-space-sm p-space-sm rounded-lg border border-outline-variant/60">
        <div class="w-10 h-10 rounded-full bg-surface-container-high text-primary font-bold flex items-center justify-center shrink-0">${esc(iniciales)}</div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-title-md text-title-md text-on-surface">${esc(p.nombre)}</span>
            <span class="px-2 py-0.5 rounded text-xs font-bold ${COLOR_CARGO[p.cargo] || ''}">${esc(p.cargo)}</span>
            ${p.id === yo ? '<span class="text-xs text-on-surface-variant">(tú)</span>' : ''}
          </div>
          <p class="text-sm text-on-surface-variant">${esc(p.correo)} · ${esc(p.telefono)} · RUT ${esc(p.rut)}</p>
          <div class="flex flex-wrap gap-1 mt-1">
            ${p.habilidades.length
              ? p.habilidades.map((h) => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-low text-xs text-on-surface">
                  <span class="material-symbols-outlined text-[14px]">${iconoHabilidad(h)}</span>${esc(h)}</span>`).join('')
              : '<span class="text-xs text-outline">Sin habilidades registradas</span>'}
          </div>
        </div>
      </div>`;
  }

  // Carga la lista del equipo
  async function cargarEquipo() {
    try {
      const datos = await api('/api/organizacion/equipo');
      lista.innerHTML = datos.equipo.map((p) => tarjetaIntegrante(p, datos.yo)).join('');
      document.getElementById('total-equipo').textContent = `${datos.equipo.length} ${datos.equipo.length === 1 ? 'persona' : 'personas'}`;
    } catch (error) {
      mensaje(lista, error.message, 'error');
    }
  }

  // Carga las habilidades como botones para marcar
  async function cargarHabilidades() {
    try {
      const { habilidades } = await api('/api/catalogos');
      cajaHabilidades.innerHTML = habilidades.map((h) => `
        <button type="button" data-habilidad="${h.id}" aria-pressed="false"
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-outline-variant text-sm text-on-surface hover:bg-surface-container-high">
          <span class="material-symbols-outlined text-[16px]">${iconoHabilidad(h.nombre)}</span>${esc(h.nombre)}</button>`).join('');
    } catch (error) {
      cajaHabilidades.textContent = error.message;
    }
  }

  // Marca o desmarca una habilidad
  cajaHabilidades.addEventListener('click', (ev) => {
    const chip = ev.target.closest('[data-habilidad]');
    if (!chip) return;
    const id = Number(chip.dataset.habilidad);
    const marcada = !elegidas.has(id);
    if (marcada) elegidas.add(id); else elegidas.delete(id);
    chip.setAttribute('aria-pressed', String(marcada));
    chip.classList.toggle('bg-secondary-container', marcada);
    chip.classList.toggle('border-secondary', marcada);
  });

  // Muestra un mensaje bajo el formulario
  function avisar(texto, esError) {
    cajaMensaje.textContent = texto;
    cajaMensaje.classList.remove('hidden');
    cajaMensaje.classList.toggle('bg-error-container', esError);
    cajaMensaje.classList.toggle('text-on-error-container', esError);
    cajaMensaje.classList.toggle('bg-secondary-container', !esError);
    cajaMensaje.classList.toggle('text-on-secondary-container', !esError);
  }

  // Lee un campo del formulario
  const valor = (id) => document.getElementById(id).value.trim();

  // Envía el formulario para crear la cuenta
  formulario.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const datos = {
      nombres: valor('eq-nombres'),
      apellido_paterno: valor('eq-apellido-paterno'),
      apellido_materno: valor('eq-apellido-materno'),
      rut: valor('eq-rut'),
      telefono: valor('eq-telefono'),
      correo: valor('eq-correo'),
      contrasena: document.getElementById('eq-contrasena').value,
      cargo: document.getElementById('eq-cargo').value,
      habilidades: [...elegidas]
    };
    if (!datos.nombres || !datos.apellido_paterno || !datos.rut || !datos.telefono || !datos.correo) {
      return avisar('Completa los campos marcados con *.', true);
    }
    if (!VA.validar.nombre(datos.nombres) || !VA.validar.nombre(datos.apellido_paterno) ||
        (datos.apellido_materno && !VA.validar.nombre(datos.apellido_materno))) {
      return avisar('Los nombres y apellidos solo pueden tener letras.', true);
    }
    if (!VA.validar.celular(datos.telefono)) return avisar('El celular debe tener +56 y 9 números (ej: +56912345678).', true);
    if (!VA.validar.correo(datos.correo)) return avisar('El correo no es válido.', true);
    if (!VA.validar.contrasena(datos.contrasena)) return avisar('La contraseña inicial debe tener entre 8 y 72 caracteres, con letras y números.', true);

    boton.disabled = true;
    try {
      const resultado = await enviar('/api/organizacion/equipo', datos);
      avisar(resultado.mensaje, false);
      formulario.reset();
      document.getElementById('eq-telefono').value = '+569';
      elegidas.clear();
      cajaHabilidades.querySelectorAll('[data-habilidad]').forEach((chip) => {
        chip.setAttribute('aria-pressed', 'false');
        chip.classList.remove('bg-secondary-container', 'border-secondary');
      });
      await cargarEquipo();
    } catch (error) {
      avisar(error.message, true);
    } finally {
      boton.disabled = false;
    }
  });

  // Solo el Jefe ve el formulario activo
  async function revisarPermiso() {
    try {
      const panel = await api('/api/organizacion/panel');
      rellenar(document, { org_nombre: panel.organizacion.nombre });
      if (!panel.miembro.permisos.equipo) {
        document.getElementById('aviso-sin-permiso').classList.remove('hidden');
        formulario.classList.add('hidden');
      }
    } catch (error) {
      // si falla, el servidor igual rechaza a quien no sea Jefe
    }
  }

  revisarPermiso();
  cargarEquipo();
  cargarHabilidades();
})();
