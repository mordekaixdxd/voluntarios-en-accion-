// RegistroOrganizacion.html: pasos del formulario y envío a POST /api/registro/organizacion
const { rutValido, darFormatoRut, separarNombre, leerCampo, mostrarMensaje, enviarDatos } = Registro;

const formularioOrganizacion = document.getElementById('form-registro-organizacion');
const TOTAL_PASOS = 5;

let pasoActual = 1;

// Revisa los datos de UN paso. Devuelve null si está bien, o { campo, texto } con el primer error.
function revisarPaso(numero) {
  const correo = leerCampo('correo');
  const contrasena = document.getElementById('contrasena').value;
  switch (numero) {
    case 1:
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { campo: 'correo', texto: 'El correo no es válido.' };
      if (!VA.validar.contrasena(contrasena)) return { campo: 'contrasena', texto: 'La contraseña debe tener entre 8 y 72 caracteres, con letras y números.' };
      if (contrasena !== document.getElementById('confirmar-contrasena').value) return { campo: 'confirmar-contrasena', texto: 'Las contraseñas no coinciden.' };
      return null;
    case 2:
      if (!leerCampo('tipo')) return { campo: 'tipo', texto: 'Elige el tipo de organización.' };
      if (!leerCampo('razon-social')) return { campo: 'razon-social', texto: 'Falta la razón social.' };
      if (!leerCampo('nombre-organizacion')) return { campo: 'nombre-organizacion', texto: 'Falta el nombre de la organización.' };
      if (!rutValido(leerCampo('rut'))) return { campo: 'rut', texto: 'El RUT de la organización no es válido.' };
      return null;
    case 3:
      if (!leerCampo('comuna')) return { campo: 'comuna', texto: 'Elige la comuna de la sede.' };
      if (!leerCampo('direccion')) return { campo: 'direccion', texto: 'Falta la dirección.' };
      if (!VA.validar.celular(leerCampo('telefono'))) return { campo: 'telefono', texto: 'El celular debe tener +56 y 9 números (ej: +56912345678).' };
      return null;
    case 4:
      if (!separarNombre(leerCampo('representante-nombre'))) return { campo: 'representante-nombre', texto: 'Escribe nombre y apellidos del Jefe.' };
      if (!VA.validar.nombre(leerCampo('representante-nombre'))) return { campo: 'representante-nombre', texto: 'El nombre del Jefe solo puede tener letras.' };
      if (!rutValido(leerCampo('representante-rut'))) return { campo: 'representante-rut', texto: 'El RUT del representante no es válido.' };
      return null;
    default:
      return null; // el paso 5 es la confirmación
  }
}

// Primer paso que todavía tiene errores (si todos están bien, devuelve 5)
function primerPasoIncompleto() {
  for (let n = 1; n < TOTAL_PASOS; n++) {
    if (revisarPaso(n)) return n;
  }
  return TOTAL_PASOS;
}

// Las pestañas de los pasos que aún no se pueden abrir se ven desactivadas
function actualizarPestanas() {
  const hasta = primerPasoIncompleto();
  for (let i = 1; i <= TOTAL_PASOS; i++) {
    const pestana = document.getElementById('pestana-paso-' + i);
    if (!pestana) continue;
    const bloqueada = i > hasta;
    pestana.disabled = bloqueada;
    pestana.classList.toggle('opacity-40', bloqueada);
    pestana.classList.toggle('cursor-not-allowed', bloqueada);
  }
}

// Muestra solo el paso elegido. Para avanzar, los pasos anteriores deben estar completos.
function irAPaso(numero) {
  if (numero < 1 || numero > TOTAL_PASOS) return;
  if (numero > pasoActual) {
    for (let n = 1; n < numero; n++) {
      const error = revisarPaso(n);
      if (error) {
        if (n !== pasoActual) mostrarPaso(n);
        marcarError(error.campo, error.texto);
        return;
      }
    }
  }
  const caja = document.getElementById('mensaje-registro');
  if (caja) caja.remove();
  mostrarPaso(numero);
}

// Muestra el paso del formulario elegido
function mostrarPaso(numero, desplazar = true) {
  pasoActual = numero;
  for (let i = 1; i <= TOTAL_PASOS; i++) {
    const contenido = document.getElementById('paso-' + i);
    const pestana = document.getElementById('pestana-paso-' + i);
    const esActual = i === numero;
    if (contenido) contenido.classList.toggle('hidden', !esActual);
    if (pestana) {
      pestana.classList.toggle('bg-primary', esActual);
      pestana.classList.toggle('text-on-primary', esActual);
      pestana.classList.toggle('bg-surface-container', !esActual);
      pestana.classList.toggle('text-on-surface-variant', !esActual);
    }
  }
  const barra = document.getElementById('barra-avance');
  if (barra) barra.style.width = `${(numero / TOTAL_PASOS) * 100}%`;
  actualizarPestanas();
  if (desplazar) window.scrollTo({ top: 120, behavior: 'smooth' });
}

// Avisa si usan un correo personal (gmail, hotmail...) en vez de uno de la organización
function revisarCorreo(correo) {
  const aviso = document.getElementById('aviso-dominio');
  if (!aviso) return;
  const esPersonal = /@(gmail|hotmail|yahoo|outlook)\./i.test(correo);
  aviso.classList.toggle('hidden', !esPersonal);
}

// Barra de seguridad de la contraseña (3 niveles)
function medirContrasena(contrasena) {
  const barras = [1, 2, 3].map((n) => document.getElementById('barra-clave-' + n));
  const texto = document.getElementById('texto-clave');
  if (!texto || barras.includes(null)) return;

  let puntos = 0;
  if (contrasena.length >= 8) puntos++;
  if (/[A-Z]/.test(contrasena) && /[0-9]/.test(contrasena)) puntos++;
  if (/[^A-Za-z0-9]/.test(contrasena) && contrasena.length >= 10) puntos++;

  const color = puntos === 1 ? 'bg-error' : puntos === 2 ? 'bg-secondary' : 'bg-primary';
  barras.forEach((barra, i) => {
    barra.className = 'flex-1 rounded-full ' + (i < puntos ? color : 'bg-surface-container-highest');
  });
  const mensajes = [
    'Mínimo 8 caracteres.',
    'Contraseña débil. Agrega mayúsculas y números.',
    'Seguridad media.',
    'Contraseña segura.'
  ];
  texto.textContent = contrasena.length ? mensajes[puntos] : mensajes[0];
}

// Da formato al RUT (organización o representante) y muestra si es válido
function formatearRut(campo) {
  const limpio = darFormatoRut(campo);
  if (campo.id !== 'rut') return;
  const insignia = document.getElementById('insignia-rut');
  const estado = document.getElementById('estado-rut');
  if (limpio.length < 8 || !estado) return;
  const valido = rutValido(limpio);
  if (insignia) insignia.classList.toggle('hidden', !valido);
  estado.textContent = valido ? 'RUT válido' : 'RUT no válido';
  estado.className = 'font-label-sm text-label-sm font-bold ' + (valido ? 'text-secondary' : 'text-error');
}

// Marca o desmarca un área de trabajo
function marcarArea(boton) {
  const marcada = !boton.classList.contains('bg-primary');
  boton.classList.toggle('bg-primary', marcada);
  boton.classList.toggle('text-on-primary', marcada);
  boton.classList.toggle('bg-surface-container', !marcada);
  boton.classList.toggle('text-on-surface', !marcada);
}

// Muestra el nombre del PDF elegido
['doc-vigencia', 'doc-estatutos', 'doc-sii'].forEach((id) => {
  const campoArchivo = document.getElementById(id);
  if (!campoArchivo) return;
  campoArchivo.addEventListener('change', () => {
    const archivo = campoArchivo.files[0];
    const etiqueta = document.getElementById(`${id}-label`);
    if (archivo && etiqueta) etiqueta.textContent = archivo.name.length > 20 ? archivo.name.slice(0, 18) + '...' : archivo.name;
  });
});

// Si un dato está mal: va al paso de ese campo y muestra el error
function marcarError(idCampo, texto) {
  const campo = document.getElementById(idCampo);
  const paso = campo && campo.closest('[id^="paso-"]');
  if (paso) mostrarPaso(Number(paso.id.replace('paso-', '')));
  if (campo) campo.focus();
  mostrarMensaje(formularioOrganizacion, texto, true);
}

// Envía el registro de la organización al servidor
async function enviarRegistroOrganizacion(evento) {
  evento.preventDefault();
  const formulario = formularioOrganizacion;
  const representante = separarNombre(leerCampo('representante-nombre'));
  const correo = leerCampo('correo');
  const contrasena = document.getElementById('contrasena').value;

  for (let n = 1; n < TOTAL_PASOS; n++) {
    const error = revisarPaso(n);
    if (error) return marcarError(error.campo, error.texto);
  }
  const declaracion = formulario.querySelector('input[type="checkbox"][required]');
  if (declaracion && !declaracion.checked) return mostrarMensaje(formulario, 'Debes aceptar la declaración para enviar.', true);

  const datos = {
    correo,
    contrasena,
    tipo: leerCampo('tipo'),
    razon_social: leerCampo('razon-social'),
    nombre: leerCampo('nombre-organizacion'),
    nombre_fantasia: leerCampo('nombre-fantasia'),
    rut: leerCampo('rut'),
    id_comuna: Number(leerCampo('comuna')),
    direccion: leerCampo('direccion'),
    telefono: leerCampo('telefono'),
    jefe_nombres: representante.nombres,
    jefe_apellido_paterno: representante.paterno,
    jefe_apellido_materno: representante.materno,
    jefe_rut: leerCampo('representante-rut')
  };

  const botonEnviar = formulario.querySelector('button[type="submit"]');
  const textoOriginal = botonEnviar.innerHTML;
  botonEnviar.disabled = true;
  botonEnviar.textContent = 'Enviando...';

  try {
    await enviarDatos('/api/registro/organizacion', datos);
    document.getElementById('modal-exito').classList.remove('hidden');
    setTimeout(() => { location.href = 'InicioSesion.html'; }, 4000);
  } catch (error) {
    mostrarMensaje(formulario, error.message, true);
    botonEnviar.disabled = false;
    botonEnviar.innerHTML = textoOriginal;
  }
}

if (formularioOrganizacion) {
  formularioOrganizacion.addEventListener('input', actualizarPestanas);
  formularioOrganizacion.addEventListener('change', actualizarPestanas);
  mostrarPaso(1, false);

  // Los pasos ocultos impiden usar la validación del navegador: se revisa en enviarRegistroOrganizacion
  formularioOrganizacion.setAttribute('novalidate', '');
  formularioOrganizacion.addEventListener('submit', enviarRegistroOrganizacion);
}
