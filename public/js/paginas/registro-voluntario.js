// RegistroVoluntario.html: pasos del formulario y envío a POST /api/registro/voluntario
const { rutValido, darFormatoRut, separarNombre, leerCampo, mostrarMensaje, enviarDatos } = Registro;

const formularioVoluntario = document.getElementById('form-registro-voluntario');

const DIAS_DE_LA_SEMANA = { LUN: 'lunes', MAR: 'martes', 'MIÉ': 'miercoles', JUE: 'jueves', VIE: 'viernes', 'SÁB': 'sabado', DOM: 'domingo' };

// Palabra que aparece en el texto de cada casilla → valor que se guarda en ficha_medica.limitaciones
const LIMITACIONES = [
  ['esfuerzo', 'esfuerzo_fisico'],
  ['altura', 'altura'],
  ['humo', 'humo'],
  ['de pie', 'de_pie_prolongado']
];

// Baja hasta el paso elegido y lo marca en el menú de la izquierda
function irAPaso(numero) {
  const paso = document.getElementById('paso-' + numero);
  if (paso) paso.scrollIntoView({ behavior: 'smooth', block: 'start' });

  for (let i = 1; i <= 5; i++) {
    const opcion = document.getElementById('menu-paso-' + i);
    if (!opcion) continue;
    const esActual = i === numero;
    opcion.classList.toggle('bg-secondary/10', esActual);
    opcion.classList.toggle('font-bold', esActual);
    opcion.classList.toggle('border', esActual);
    opcion.classList.toggle('border-secondary/30', esActual);
    opcion.classList.toggle('text-primary', esActual);
  }

  const porcentaje = Math.round((numero / 5) * 100) + '%';
  const barra = document.getElementById('barra-avance');
  const texto = document.getElementById('porcentaje-avance');
  if (barra) barra.style.width = porcentaje;
  if (texto) texto.textContent = porcentaje;
}

// Marca o desmarca una habilidad (los botones los crea formularios.js)
function marcarHabilidad(boton) {
  const marcada = !boton.classList.contains('active');
  boton.classList.toggle('active', marcada);
  boton.classList.toggle('bg-primary', marcada);
  boton.classList.toggle('text-on-primary', marcada);
  boton.classList.toggle('shadow-sm', marcada);
  boton.classList.toggle('bg-surface-container-high', !marcada);
  boton.classList.toggle('text-on-surface-variant', !marcada);
  boton.setAttribute('aria-pressed', String(marcada));

  const total = document.querySelectorAll('#lista-habilidades .skill-chip.active').length;
  const contador = document.getElementById('contador-habilidades');
  if (contador) contador.textContent = total + (total === 1 ? ' seleccionada' : ' seleccionadas');
}

// Marca o desmarca un día disponible
function marcarDia(boton) {
  const marcado = !boton.classList.contains('bg-primary');
  boton.classList.toggle('bg-primary', marcado);
  boton.classList.toggle('text-on-primary', marcado);
  boton.classList.toggle('shadow-sm', marcado);
  boton.classList.toggle('font-bold', marcado);
  boton.classList.toggle('bg-surface-container-high', !marcado);
  boton.classList.toggle('text-on-surface', !marcado);
  boton.classList.toggle('font-semibold', !marcado);
  boton.setAttribute('aria-pressed', String(marcado));
}

// Si no tiene vehículo, la licencia se ve desactivada
function mostrarLicencia(vehiculo) {
  const caja = document.getElementById('caja-licencia');
  if (!caja) return;
  const sinVehiculo = vehiculo === 'none';
  caja.classList.toggle('opacity-50', sinVehiculo);
  caja.classList.toggle('pointer-events-none', sinVehiculo);
}

// Da formato al RUT y muestra si es válido
function formatearRut(campo) {
  const limpio = darFormatoRut(campo);
  const estado = document.getElementById('estado-rut');
  if (!estado) return;
  if (limpio.length < 8) {
    estado.textContent = '';
    return;
  }
  const valido = rutValido(limpio);
  estado.innerHTML = `<span class="material-symbols-outlined text-[15px]">${valido ? 'check_circle' : 'error'}</span> ${valido ? 'RUT válido' : 'RUT no válido'}`;
  estado.className = 'font-label-sm text-label-sm font-bold flex items-center gap-1 ' + (valido ? 'text-secondary' : 'text-error');
}

// Edad: el calendario no deja elegir fechas de menores de 18, y el aviso solo aparece si corresponde
const campoFecha = document.getElementById('fecha-nacimiento');

// Fecha de hace 18 años (la edad mínima)
function fechaHace18Anios() {
  const hoy = new Date();
  const limite = new Date(hoy.getFullYear() - 18, hoy.getMonth(), hoy.getDate());
  // Agrega un 0 adelante (ej: 5 -> 05)
  const dos = (n) => String(n).padStart(2, '0');
  return `${limite.getFullYear()}-${dos(limite.getMonth() + 1)}-${dos(limite.getDate())}`;
}

// Revisa si la persona es mayor de edad
function esMayorDeEdad(fechaTexto) {
  return Boolean(fechaTexto) && fechaTexto <= fechaHace18Anios(); // las fechas AAAA-MM-DD se pueden comparar como texto
}

// Muestra el aviso si la persona es menor de 18
function revisarEdad() {
  const aviso = document.getElementById('aviso-edad');
  if (aviso) aviso.classList.toggle('hidden', !campoFecha.value || esMayorDeEdad(campoFecha.value));
}

if (campoFecha) {
  campoFecha.max = fechaHace18Anios();
  campoFecha.min = '1920-01-01';
  campoFecha.addEventListener('change', revisarEdad);
  campoFecha.addEventListener('input', revisarEdad);
}

// Días que el voluntario puede ayudar
function diasElegidos() {
  return Array.from(formularioVoluntario.querySelectorAll('.day-btn.bg-primary'))
    .map((boton) => DIAS_DE_LA_SEMANA[boton.textContent.trim().toUpperCase()])
    .filter(Boolean);
}

// Limitaciones físicas que marcó el voluntario
function limitacionesElegidas() {
  const elegidas = [];
  formularioVoluntario.querySelectorAll('input[type="checkbox"]').forEach((casilla) => {
    if (!casilla.checked) return;
    const texto = (casilla.closest('label') || casilla.parentElement).textContent.toLowerCase();
    const limitacion = LIMITACIONES.find(([palabra]) => texto.includes(palabra));
    if (limitacion) elegidas.push(limitacion[1]);
  });
  return elegidas;
}

// Envía el registro del voluntario al servidor
async function enviarRegistroVoluntario(evento) {
  evento.preventDefault();
  const formulario = formularioVoluntario;
  const nombre = separarNombre(leerCampo('nombre-completo'));
  const contrasena = document.getElementById('contrasena').value;
  const dias = diasElegidos();

  // Revisiones antes de enviar (el servidor vuelve a revisar todo)
  if (!VA.validar.correo(leerCampo('correo'))) return mostrarMensaje(formulario, 'El correo no es válido.', true);
  if (!VA.validar.contrasena(contrasena)) return mostrarMensaje(formulario, 'La contraseña debe tener entre 8 y 72 caracteres, con letras y números.', true);
  if (contrasena !== document.getElementById('confirmar-contrasena').value) return mostrarMensaje(formulario, 'Las contraseñas no coinciden.', true);
  if (!nombre) return mostrarMensaje(formulario, 'Escribe tu nombre y tus apellidos.', true);
  if (!VA.validar.nombre(leerCampo('nombre-completo'))) return mostrarMensaje(formulario, 'Tu nombre solo puede tener letras.', true);
  if (!VA.validar.celular(leerCampo('telefono'))) return mostrarMensaje(formulario, 'Tu celular debe tener +56 y 9 números (ej: +56912345678).', true);
  if (!VA.validar.nombre(leerCampo('contacto-nombre'))) return mostrarMensaje(formulario, 'El nombre del contacto de emergencia solo puede tener letras.', true);
  if (!VA.validar.celular(leerCampo('contacto-telefono'))) return mostrarMensaje(formulario, 'El celular del contacto debe tener +56 y 9 números.', true);
  if (!rutValido(leerCampo('rut'))) return mostrarMensaje(formulario, 'El RUT no es válido.', true);
  if (!esMayorDeEdad(leerCampo('fecha-nacimiento'))) return mostrarMensaje(formulario, 'Debes ser mayor de 18 años para registrarte.', true);
  if (!leerCampo('comuna')) return mostrarMensaje(formulario, 'Elige tu comuna.', true);
  if (!dias.length) return mostrarMensaje(formulario, 'Elige al menos un día disponible.', true);

  const parentesco = document.getElementById('contacto-parentesco');
  const textoParentesco = parentesco ? parentesco.options[parentesco.selectedIndex].text.toLowerCase() : '';

  const datos = {
    correo: leerCampo('correo'),
    contrasena,
    nombres: nombre.nombres,
    apellido_paterno: nombre.paterno,
    apellido_materno: nombre.materno,
    rut: leerCampo('rut'),
    fecha_nacimiento: leerCampo('fecha-nacimiento'),
    telefono: leerCampo('telefono'),
    id_comuna: Number(leerCampo('comuna')),
    dias_disponibles: dias,
    puede_trasladarse: leerCampo('vehiculo') !== 'none',
    habilidades: Array.from(formulario.querySelectorAll('.skill-chip.active')).map((boton) => Number(boton.dataset.idHabilidad)),
    alergias: leerCampo('alergias'),
    limitaciones: limitacionesElegidas(),
    contacto_emergencia: `${leerCampo('contacto-nombre')} (${textoParentesco})`,
    telefono_emergencia: leerCampo('contacto-telefono')
  };

  const botonEnviar = formulario.querySelector('button[type="submit"]');
  const textoOriginal = botonEnviar.innerHTML;
  botonEnviar.disabled = true;
  botonEnviar.textContent = 'Creando cuenta...';

  try {
    const resultado = await enviarDatos('/api/registro/voluntario', datos);
    mostrarMensaje(formulario, resultado.mensaje + ' Te llevamos al inicio de sesión...', false);
    setTimeout(() => { location.href = 'InicioSesion.html'; }, 2500);
  } catch (error) {
    mostrarMensaje(formulario, error.message, true);
    botonEnviar.disabled = false;
    botonEnviar.innerHTML = textoOriginal;
  }
}

if (formularioVoluntario) formularioVoluntario.addEventListener('submit', enviarRegistroVoluntario);
