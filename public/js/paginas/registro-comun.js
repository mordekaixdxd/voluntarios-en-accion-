// Funciones que usan las dos páginas de registro (voluntario y organización)
const Registro = (function () {
  // Revisa el dígito verificador del RUT (módulo 11)
  function rutValido(texto) {
    const limpio = String(texto || '').replace(/[^0-9kK]/g, '').toUpperCase();
    const cuerpo = limpio.slice(0, -1);
    const digito = limpio.slice(-1);
    if (cuerpo.length < 7 || cuerpo.length > 8) return false;
    if (/^(\d)\1+$/.test(cuerpo)) return false; // 11.111.111-1, 22.222.222-2... cumplen el módulo 11 pero son de prueba

    let suma = 0;
    let multiplicador = 2;
    for (let i = cuerpo.length - 1; i >= 0; i--) {
      suma += Number(cuerpo[i]) * multiplicador;
      multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
    }
    const resto = 11 - (suma % 11);
    const esperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
    return esperado === digito;
  }

  // Escribe el RUT con puntos y guion mientras el usuario tipea: 12.345.678-5
  function darFormatoRut(campo) {
    // Solo números y la K, y la K solo puede ir al final (es el dígito verificador)
    let limpio = campo.value.replace(/[^0-9kK]/g, '').toUpperCase().slice(0, 9);
    limpio = limpio.slice(0, -1).replace(/K/g, '') + limpio.slice(-1);
    if (limpio.length < 2) {
      campo.value = limpio;
      return limpio;
    }
    const cuerpoConPuntos = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    campo.value = `${cuerpoConPuntos}-${limpio.slice(-1)}`;
    return limpio;
  }

  // "Camila Andrea Valenzuela Rojas" → nombres: Camila Andrea, paterno: Valenzuela, materno: Rojas
  function separarNombre(nombreCompleto) {
    const palabras = String(nombreCompleto || '').trim().split(/\s+/).filter(Boolean);
    if (palabras.length < 2) return null;
    if (palabras.length === 2) return { nombres: palabras[0], paterno: palabras[1], materno: '' };
    return {
      nombres: palabras.slice(0, -2).join(' '),
      paterno: palabras[palabras.length - 2],
      materno: palabras[palabras.length - 1]
    };
  }

  // Lee lo que el usuario escribió en un campo
  function leerCampo(id) {
    const campo = document.getElementById(id);
    return campo ? campo.value.trim() : '';
  }

  // Muestra un mensaje (verde o rojo) justo arriba del botón de enviar
  function mostrarMensaje(formulario, texto, esError) {
    let caja = document.getElementById('mensaje-registro');
    if (!caja) {
      caja = document.createElement('p');
      caja.id = 'mensaje-registro';
      caja.setAttribute('role', 'alert');
      const botonEnviar = formulario.querySelector('button[type="submit"]');
      botonEnviar.parentElement.insertBefore(caja, botonEnviar.parentElement.firstChild);
    }
    caja.textContent = texto;
    caja.className = 'w-full mb-space-sm font-label-md text-label-md rounded-lg px-space-md py-space-sm ' +
      (esError ? 'bg-error-container text-on-error-container' : 'bg-secondary-container text-on-secondary-container');
    caja.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Envía los datos a la API y devuelve la respuesta (o lanza el error que mandó el servidor)
  async function enviarDatos(ruta, datos) {
    const respuesta = await fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    const resultado = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(resultado.error || 'No se pudo completar el registro');
    return resultado;
  }

  return { rutValido, darFormatoRut, separarNombre, leerCampo, mostrarMensaje, enviarDatos };
})();
