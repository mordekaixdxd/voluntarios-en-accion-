// RegistroVoluntario.html y RegistroOrganizacion.html: envían el formulario a la API
// Se carga después de formularios.js (que llena comunas y habilidades)
(function () {
  // ---------- utilidades ----------
  function rutValido(texto) {
    const limpio = String(texto || '').replace(/[^0-9kK]/g, '').toUpperCase();
    const cuerpo = limpio.slice(0, -1);
    const dv = limpio.slice(-1);
    if (cuerpo.length < 7 || cuerpo.length > 8) return false;
    let suma = 0;
    let multiplo = 2;
    for (let i = cuerpo.length - 1; i >= 0; i--) {
      suma += Number(cuerpo[i]) * multiplo;
      multiplo = multiplo === 7 ? 2 : multiplo + 1;
    }
    const resto = 11 - (suma % 11);
    return (resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)) === dv;
  }

  // "Camila Andrea Valenzuela Rojas" → nombres + apellido paterno + apellido materno
  function separarNombre(completo) {
    const partes = String(completo || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length < 2) return null;
    if (partes.length === 2) return { nombres: partes[0], paterno: partes[1], materno: '' };
    return { nombres: partes.slice(0, -2).join(' '), paterno: partes[partes.length - 2], materno: partes[partes.length - 1] };
  }

  const valor = (id) => (document.getElementById(id) ? document.getElementById(id).value.trim() : '');

  function cajaMensaje(form) {
    let caja = document.getElementById('mensaje-registro');
    if (!caja) {
      caja = document.createElement('p');
      caja.id = 'mensaje-registro';
      caja.setAttribute('role', 'alert');
      const boton = form.querySelector('button[type="submit"]');
      boton.parentElement.insertBefore(caja, boton.parentElement.firstChild);
    }
    return caja;
  }

  function mostrar(form, texto, error) {
    const caja = cajaMensaje(form);
    caja.textContent = texto;
    caja.className = 'w-full mb-space-sm font-label-md text-label-md rounded-lg px-space-md py-space-sm ' +
      (error ? 'bg-error-container text-on-error-container' : 'bg-secondary-container text-on-secondary-container');
  }

  async function enviar(url, datos) {
    const respuesta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    const json = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(json.error || 'No se pudo completar el registro');
    return json;
  }

  async function procesar(form, url, datos, textoBoton) {
    const boton = form.querySelector('button[type="submit"]');
    const original = boton.innerHTML;
    boton.disabled = true;
    boton.textContent = textoBoton;
    try {
      const r = await enviar(url, datos);
      mostrar(form, r.mensaje + ' Te llevamos al inicio de sesión...', false);
      setTimeout(() => { location.href = 'InicioSesion.html'; }, 2500);
    } catch (error) {
      mostrar(form, error.message, true);
      boton.disabled = false;
      boton.innerHTML = original;
    }
  }

  // ---------- registro de voluntario ----------
  const formVoluntario = document.getElementById('registro-voluntario-form');
  if (formVoluntario) {
    const DIAS = { LUN: 'lunes', MAR: 'martes', 'MIÉ': 'miercoles', JUE: 'jueves', VIE: 'viernes', 'SÁB': 'sabado', DOM: 'domingo' };
    const LIMITACION = [
      ['esfuerzo', 'esfuerzo_fisico'], ['altura', 'altura'], ['humo', 'humo'], ['de pie', 'de_pie_prolongado']
    ];

    // Reemplaza la validación de RUT de la página por una real (módulo 11)
    window.formatAndValidateRUT = function (input) {
      const limpio = input.value.replace(/[^0-9kK]/g, '').toUpperCase();
      input.value = limpio.length > 1 ? `${limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${limpio.slice(-1)}` : limpio;
      const estado = document.getElementById('rut-status');
      if (!estado) return;
      const ok = rutValido(limpio);
      estado.innerHTML = `<span class="material-symbols-outlined text-[15px]">${ok ? 'check_circle' : 'error'}</span> ${ok ? 'RUT válido' : 'RUT no válido'}`;
      estado.className = 'font-label-sm text-label-sm font-bold flex items-center gap-1 ' + (ok ? 'text-secondary' : 'text-error');
    };
    const estadoRut = document.getElementById('rut-status');
    if (estadoRut) estadoRut.textContent = '';

    window.handleRegistrationSubmit = function (evento) {
      evento.preventDefault();
      const f = formVoluntario;
      const nombre = separarNombre(valor('full-name'));

      if (valor('user-password').length < 8) return mostrar(f, 'La contraseña debe tener al menos 8 caracteres.', true);
      if (valor('user-password') !== valor('user-password-confirm')) return mostrar(f, 'Las contraseñas no coinciden.', true);
      if (!nombre) return mostrar(f, 'Escribe tu nombre y tus apellidos.', true);
      if (!rutValido(valor('rut-input'))) return mostrar(f, 'El RUT no es válido.', true);
      if (!valor('commune-select')) return mostrar(f, 'Elige tu comuna.', true);

      const dias = Array.from(f.querySelectorAll('.day-btn.bg-primary'))
        .map((b) => DIAS[b.textContent.trim().toUpperCase()]).filter(Boolean);
      if (!dias.length) return mostrar(f, 'Elige al menos un día disponible.', true);

      const limitaciones = [];
      f.querySelectorAll('input[type="checkbox"]').forEach((c) => {
        if (!c.checked) return;
        const texto = (c.closest('label') || c.parentElement).textContent.toLowerCase();
        const encontrada = LIMITACION.find(([palabra]) => texto.includes(palabra));
        if (encontrada) limitaciones.push(encontrada[1]);
      });

      const parentesco = document.getElementById('contact-relationship');
      const textoParentesco = parentesco ? parentesco.options[parentesco.selectedIndex].text.toLowerCase() : '';

      procesar(f, '/api/registro/voluntario', {
        correo: valor('user-email'),
        contrasena: document.getElementById('user-password').value,
        nombres: nombre.nombres,
        apellido_paterno: nombre.paterno,
        apellido_materno: nombre.materno,
        rut: valor('rut-input'),
        fecha_nacimiento: valor('birthdate'),
        telefono: valor('phone-operational'),
        id_comuna: Number(valor('commune-select')),
        dias_disponibles: dias,
        puede_trasladarse: valor('vehicle-select') !== 'none',
        habilidades: Array.from(f.querySelectorAll('.skill-chip.active')).map((b) => Number(b.dataset.idHabilidad)),
        alergias: valor('medical-notes'),
        limitaciones,
        contacto_emergencia: `${valor('contact-name')} (${textoParentesco})`,
        telefono_emergencia: valor('contact-phone')
      }, 'Creando cuenta...');
    };
  }

  // ---------- registro de organización ----------
  const formOrganizacion = document.getElementById('registroOrgForm');
  if (formOrganizacion) {
    // Los pasos ocultos no dejan usar la validación del navegador: se valida aquí
    formOrganizacion.setAttribute('novalidate', '');

    function error(idCampo, texto) {
      const campo = document.getElementById(idCampo);
      const paso = campo && campo.closest('[id^="step-content-"]');
      if (paso && typeof window.goToStep === 'function') window.goToStep(Number(paso.id.replace('step-content-', '')));
      if (campo) campo.focus();
      mostrar(formOrganizacion, texto, true);
      document.getElementById('mensaje-registro').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    window.handleSubmit = function () {
      const representante = separarNombre(valor('rep-name'));
      const correo = valor('org-email');
      const contrasena = document.getElementById('org-password').value;

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return error('org-email', 'El correo no es válido.');
      if (contrasena.length < 8) return error('org-password', 'La contraseña debe tener al menos 8 caracteres.');
      if (contrasena !== document.getElementById('org-password-confirm').value) return error('org-password-confirm', 'Las contraseñas no coinciden.');
      if (!valor('org-type')) return error('org-type', 'Elige el tipo de organización.');
      if (!valor('org-razon')) return error('org-razon', 'Falta la razón social.');
      if (!valor('org-fantasia')) return error('org-fantasia', 'Falta el nombre de la organización.');
      if (!rutValido(valor('org-rut'))) return error('org-rut', 'El RUT de la organización no es válido.');
      if (valor('org-mission').length < 20) return error('org-mission', 'La descripción debe tener al menos 20 caracteres.');
      if (!valor('org-comuna')) return error('org-comuna', 'Elige la comuna de la sede.');
      if (!valor('org-address')) return error('org-address', 'Falta la dirección.');
      if (!valor('org-phone-247')) return error('org-phone-247', 'Falta el teléfono.');
      if (!representante) return error('rep-name', 'Escribe nombre y apellidos del representante.');
      if (!rutValido(valor('rep-rut'))) return error('rep-rut', 'El RUT del representante no es válido.');
      const declaracion = formOrganizacion.querySelector('input[type="checkbox"][required]');
      if (declaracion && !declaracion.checked) return mostrar(formOrganizacion, 'Debes aceptar la declaración para enviar.', true);

      procesar(formOrganizacion, '/api/registro/organizacion', {
        correo,
        contrasena,
        tipo: valor('org-type'),
        razon_social: valor('org-razon'),
        nombre: valor('org-fantasia'),
        rut: valor('org-rut'),
        descripcion: valor('org-mission'),
        id_comuna: Number(valor('org-comuna')),
        direccion: valor('org-address'),
        telefono: valor('org-phone-247'),
        jefe_nombres: representante.nombres,
        jefe_apellido_paterno: representante.paterno,
        jefe_apellido_materno: representante.materno,
        jefe_rut: valor('rep-rut')
      }, 'Enviando...');
    };
  }
})();
