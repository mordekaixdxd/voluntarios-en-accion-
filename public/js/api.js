// Funciones de ayuda que usan todas las páginas
(function () {
  // Pide datos al servidor (API) y los devuelve
  async function api(url) {
    const respuesta = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (respuesta.status === 401) {
      try { localStorage.removeItem('emergencias_chile_session'); } catch (e) {}
      location.href = 'InicioSesion.html';
      throw new Error('Debes iniciar sesión');
    }
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(datos.error || 'No se pudieron cargar los datos');
    return datos;
  }

  // Envía datos al servidor (POST) y devuelve la respuesta
  async function enviar(url, datos = {}) {
    const respuesta = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(datos)
    });
    if (respuesta.status === 401) {
      try { localStorage.removeItem('emergencias_chile_session'); } catch (e) {}
      location.href = 'InicioSesion.html';
      throw new Error('Debes iniciar sesión');
    }
    const resultado = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(resultado.error || 'No se pudo completar la acción');
    return resultado;
  }

  // Limpia un texto para mostrarlo seguro en la página
  function esc(valor) {
    return String(valor === null || valor === undefined ? '' : valor)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Pone un texto dentro de un elemento de la página
  function poner(elemento, valor) {
    if (!elemento) return;
    const texto = valor === null || valor === undefined ? '' : String(valor);
    const nodos = Array.prototype.filter.call(elemento.childNodes, (n) => n.nodeType === 3 && n.textContent.trim());
    if (nodos.length) {
      nodos[nodos.length - 1].textContent = ' ' + texto + ' ';
      for (let i = 0; i < nodos.length - 1; i++) nodos[i].textContent = '';
    } else if (elemento.children.length === 0) {
      elemento.textContent = texto;
    } else {
      elemento.appendChild(document.createTextNode(' ' + texto));
    }
  }

  // Llena varios campos de la página de una vez
  function rellenar(raiz, datos) {
    (raiz || document).querySelectorAll('[data-campo]').forEach((el) => {
      const campo = el.getAttribute('data-campo');
      if (Object.prototype.hasOwnProperty.call(datos, campo)) poner(el, datos[campo]);
    });
  }

  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  // Convierte un texto de fecha en fecha
  function aFecha(texto) {
    if (!texto) return null;
    const [f, h = '00:00:00'] = String(texto).split(' ');
    const [a, m, d] = f.split('-').map(Number);
    const [hh, mm] = h.split(':').map(Number);
    return new Date(a, m - 1, d, hh, mm);
  }
  const dos = (n) => String(n).padStart(2, '0');
  // Muestra la fecha completa (ej: 5 de diciembre de 2026)
  function fecha(texto) {
    const d = aFecha(texto);
    return d ? `${dos(d.getDate())} ${MESES[d.getMonth()]} ${d.getFullYear()}` : '—';
  }
  // Muestra la fecha corta (ej: 5 dic)
  function fechaCorta(texto) {
    const d = aFecha(texto);
    return d ? `${dos(d.getDate())} ${MESES[d.getMonth()]}` : '—';
  }
  // Muestra solo la hora
  function hora(texto) {
    const d = aFecha(texto);
    return d ? `${dos(d.getHours())}:${dos(d.getMinutes())}` : '—';
  }
  // Muestra fecha y hora juntas
  function fechaHora(texto) {
    return texto ? `${fechaCorta(texto)}, ${hora(texto)}` : '—';
  }
  // Muestra desde qué fecha hasta qué fecha
  function rango(inicio, termino) {
    return `${fechaCorta(inicio)} - ${fecha(termino)}`;
  }
  // Dice hace cuánto tiempo pasó algo (ej: hace 5 min)
  function hace(texto) {
    const d = aFecha(texto);
    if (!d) return '';
    const min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'Recién';
    if (min < 60) return `Hace ${min} min`;
    if (min < 60 * 24) return `Hace ${Math.round(min / 60)} h`;
    return `Hace ${Math.round(min / 1440)} días`;
  }

  const GRAVEDAD = {
    critica: { etiqueta: 'Crítica', icono: 'emergency_home', insignia: 'bg-error text-on-error', barra: 'bg-error', texto: 'text-error' },
    alta:  { etiqueta: 'Alta', icono: 'e911_emergency', insignia: 'bg-error-container text-on-error-container', barra: 'bg-[#e8590c]', texto: 'text-[#c2410c]' },
    media: { etiqueta: 'Media', icono: 'warning', insignia: 'bg-[#ffe0b2] text-[#7a4100]', barra: 'bg-[#f57c00]', texto: 'text-[#b25b00]' },
    baja:  { etiqueta: 'Baja', icono: 'info', insignia: 'bg-secondary-container text-on-secondary-container', barra: 'bg-secondary', texto: 'text-secondary' }
  };
  // Colores y texto según la gravedad de la emergencia
  function gravedad(g) { return GRAVEDAD[g] || GRAVEDAD.baja; }

  const ESTADO_POSTULACION = {
    pendiente: { etiqueta: 'Pendiente', clases: 'bg-surface-container-high text-on-surface-variant', icono: 'hourglass_top' },
    aceptada:  { etiqueta: 'Aceptada', clases: 'bg-secondary-container text-on-secondary-container', icono: 'check_circle' },
    rechazada: { etiqueta: 'Rechazada', clases: 'bg-error-container text-on-error-container', icono: 'cancel' },
    cancelada: { etiqueta: 'Cancelada', clases: 'bg-surface-container text-outline', icono: 'block' },
    retirada: { etiqueta: 'Retirado', clases: 'bg-error-container text-on-error-container', icono: 'person_off' }
  };
  // Colores y texto según el estado de la postulación
  function estadoPostulacion(e) { return ESTADO_POSTULACION[e] || ESTADO_POSTULACION.pendiente; }

  const ICONO_HABILIDAD = {
    'Primeros auxilios': 'medical_services', 'Enfermería o paramédico': 'vaccines', 'Apoyo psicológico': 'psychology',
    'Logística': 'inventory_2', 'Centro de acopio': 'warehouse', 'Conducción': 'directions_car',
    'Conducción profesional': 'local_shipping', 'Cocina': 'soup_kitchen', 'Esfuerzo físico': 'fitness_center',
    'Construcción': 'construction', 'Remoción de escombros': 'handyman', 'Apoyo en incendios': 'local_fire_department',
    'Comunicaciones por radio': 'settings_input_antenna', 'Atención de público': 'support_agent',
    'Cuidado de niños': 'child_care', 'Cuidado de adultos mayores': 'elderly', 'Cuidado de animales': 'pets',
    'Traducción o lengua de señas': 'sign_language'
  };
  // Ícono de cada habilidad
  function iconoHabilidad(nombre) { return ICONO_HABILIDAD[nombre] || 'star'; }

  // Calcula el porcentaje de cupos ocupados
  function porcentaje(parte, total) {
    return total > 0 ? Math.min(100, Math.round((parte / total) * 100)) : 0;
  }

  // Muestra un mensaje dentro de una caja (ej: "no hay resultados")
  function mensaje(contenedor, texto, icono = 'info') {
    if (!contenedor) return;
    contenedor.innerHTML = `
      <div class="col-span-full flex flex-col items-center justify-center gap-2 py-space-xl text-on-surface-variant text-center">
        <span class="material-symbols-outlined text-[36px] text-outline">${esc(icono)}</span>
        <span class="font-body-md text-body-md">${esc(texto)}</span>
      </div>`;
  }

  // Lee un dato de la dirección de la página (ej: ?id=3)
  function parametro(nombre) {
    return new URLSearchParams(location.search).get(nombre);
  }

  // RUT mientras se escribe: solo números y la K al final, con puntos y guion (12.345.678-K)
  function mascaraRut(campo) {
    let limpio = campo.value.replace(/[^0-9kK]/g, '').toUpperCase().slice(0, 9);
    limpio = limpio.slice(0, -1).replace(/K/g, '') + limpio.slice(-1);
    campo.value = limpio.length < 2
      ? limpio
      : `${limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${limpio.slice(-1)}`;
  }

  // Celular mientras se escribe: siempre parte con + y después solo números (máximo 11)
  function mascaraCelular(campo) {
    const numeros = campo.value.replace(/[^0-9]/g, '').slice(0, 11);
    campo.value = '+' + numeros;
  }

  // Nombre mientras se escribe: solo letras (con tildes y ñ), espacios, apóstrofo y guion
  function mascaraNombre(campo) {
    const limpio = campo.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]/g, '').replace(/ {2,}/g, ' ');
    if (limpio !== campo.value) campo.value = limpio;
  }

  // Revisiones que usan los formularios antes de enviar
  const validar = {
    nombre: (texto) => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,100}$/.test(String(texto).trim()),
    celular: (texto) => /^\+56[0-9]{9}$/.test(String(texto).trim()),
    correo: (texto) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(texto).trim()),
    contrasena: (texto) => texto.length >= 8 && texto.length <= 72 && /[A-Za-z]/.test(texto) && /[0-9]/.test(texto)
  };

  // Aplica las máscaras a los campos marcados con data-mascara="rut" o data-mascara="celular"
  function activarMascaras(raiz = document) {
    raiz.querySelectorAll('[data-mascara="rut"]').forEach((campo) => {
      campo.setAttribute('inputmode', 'text');
      campo.setAttribute('maxlength', '12');
      campo.addEventListener('input', () => mascaraRut(campo));
    });
    raiz.querySelectorAll('[data-mascara="nombre"]').forEach((campo) => {
      campo.setAttribute('maxlength', campo.getAttribute('maxlength') || '100');
      campo.addEventListener('input', () => mascaraNombre(campo));
    });
    raiz.querySelectorAll('[data-mascara="celular"]').forEach((campo) => {
      campo.setAttribute('inputmode', 'numeric');
      campo.setAttribute('maxlength', '12');
      if (!campo.value) campo.value = '+569';
      campo.addEventListener('input', () => mascaraCelular(campo));
      campo.addEventListener('focus', () => { if (!campo.value) campo.value = '+569'; });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => activarMascaras());
  else activarMascaras();

  window.VA = {
    api, enviar, esc, poner, rellenar, fecha, fechaCorta, hora, fechaHora, rango, hace, aFecha,
    gravedad, estadoPostulacion, iconoHabilidad, porcentaje, mensaje, parametro, mascaraRut, mascaraCelular, mascaraNombre, validar
  };
})();
