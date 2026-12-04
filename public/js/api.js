
(function () {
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

  function esc(valor) {
    return String(valor === null || valor === undefined ? '' : valor)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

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

  function rellenar(raiz, datos) {
    (raiz || document).querySelectorAll('[data-campo]').forEach((el) => {
      const campo = el.getAttribute('data-campo');
      if (Object.prototype.hasOwnProperty.call(datos, campo)) poner(el, datos[campo]);
    });
  }

  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function aFecha(texto) {
    if (!texto) return null;
    const [f, h = '00:00:00'] = String(texto).split(' ');
    const [a, m, d] = f.split('-').map(Number);
    const [hh, mm] = h.split(':').map(Number);
    return new Date(a, m - 1, d, hh, mm);
  }
  const dos = (n) => String(n).padStart(2, '0');
  function fecha(texto) {
    const d = aFecha(texto);
    return d ? `${dos(d.getDate())} ${MESES[d.getMonth()]} ${d.getFullYear()}` : '—';
  }
  function fechaCorta(texto) {
    const d = aFecha(texto);
    return d ? `${dos(d.getDate())} ${MESES[d.getMonth()]}` : '—';
  }
  function hora(texto) {
    const d = aFecha(texto);
    return d ? `${dos(d.getHours())}:${dos(d.getMinutes())}` : '—';
  }
  function fechaHora(texto) {
    return texto ? `${fechaCorta(texto)}, ${hora(texto)}` : '—';
  }
  function rango(inicio, termino) {
    return `${fechaCorta(inicio)} - ${fecha(termino)}`;
  }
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
    alta:  { etiqueta: 'Urgente', icono: 'e911_emergency', insignia: 'bg-error-container text-on-error-container', barra: 'bg-error', texto: 'text-error' },
    media: { etiqueta: 'Media', icono: 'warning', insignia: 'bg-[#ffe0b2] text-[#7a4100]', barra: 'bg-[#f57c00]', texto: 'text-[#b25b00]' },
    baja:  { etiqueta: 'Baja', icono: 'info', insignia: 'bg-secondary-container text-on-secondary-container', barra: 'bg-secondary', texto: 'text-secondary' }
  };
  function gravedad(g) { return GRAVEDAD[g] || GRAVEDAD.baja; }

  const ESTADO_POSTULACION = {
    pendiente: { etiqueta: 'Pendiente', clases: 'bg-surface-container-high text-on-surface-variant', icono: 'hourglass_top' },
    aceptada:  { etiqueta: 'Aceptada', clases: 'bg-secondary-container text-on-secondary-container', icono: 'check_circle' },
    rechazada: { etiqueta: 'Rechazada', clases: 'bg-error-container text-on-error-container', icono: 'cancel' },
    cancelada: { etiqueta: 'Cancelada', clases: 'bg-surface-container text-outline', icono: 'block' }
  };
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
  function iconoHabilidad(nombre) { return ICONO_HABILIDAD[nombre] || 'star'; }

  function porcentaje(parte, total) {
    return total > 0 ? Math.min(100, Math.round((parte / total) * 100)) : 0;
  }

  function mensaje(contenedor, texto, icono = 'info') {
    if (!contenedor) return;
    contenedor.innerHTML = `
      <div class="col-span-full flex flex-col items-center justify-center gap-2 py-space-xl text-on-surface-variant text-center">
        <span class="material-symbols-outlined text-[36px] text-outline">${esc(icono)}</span>
        <span class="font-body-md text-body-md">${esc(texto)}</span>
      </div>`;
  }

  function parametro(nombre) {
    return new URLSearchParams(location.search).get(nombre);
  }

  window.VA = {
    api, esc, poner, rellenar, fecha, fechaCorta, hora, fechaHora, rango, hace, aFecha,
    gravedad, estadoPostulacion, iconoHabilidad, porcentaje, mensaje, parametro
  };
})();
