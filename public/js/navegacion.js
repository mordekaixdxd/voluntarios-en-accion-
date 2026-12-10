// Menú de arriba: nombre del usuario, cerrar sesión, modo oscuro y ver contraseña
(function () {
  var CLAVE_SESION = 'emergencias_chile_session';

  var RUTAS = {
    'explorar-emergencias': 'ExplorarEmergencia.html',
    'mis-emergencias': 'EmergenciasVoluntariado.html',
    'panel-organizacion': 'PanelOrganizacion.html',
    'publicar-emergencia': 'PublicarEmergencia.html',
    'portal-publico': 'InicioSesion.html',
    'registro-brigadista': 'RegistroVoluntario.html',
    'acceso-coordinacion': 'InicioSesion.html',
    'verificar-organizaciones': 'AdminOrganizaciones.html',
    'equipo-organizacion': 'EquipoOrganizacion.html'
  };

  var MENU_INTERNO = ['explorar-emergencias', 'mis-emergencias', 'panel-organizacion', 'publicar-emergencia', 'verificar-organizaciones', 'equipo-organizacion'];
  var MENU_POR_ROL = {
    voluntario: ['explorar-emergencias', 'mis-emergencias'],
    organizacion: ['explorar-emergencias', 'panel-organizacion', 'publicar-emergencia', 'equipo-organizacion'],
    admin: ['verificar-organizaciones', 'explorar-emergencias']
  };

  var SECCION_DE_PAGINA = {
    'ExplorarEmergencia.html': 'explorar-emergencias',
    'DetalleEmergencia.html': 'explorar-emergencias',
    'EmergenciasVoluntariado.html': 'mis-emergencias',
    'PerfilVoluntariado.html': 'mis-emergencias',
    'PanelOrganizacion.html': 'panel-organizacion',
    'GestionEmergencia.html': 'panel-organizacion',
    'PerfilOrganizacionl.html': 'panel-organizacion',
    'PublicarEmergencia.html': 'publicar-emergencia',
    'InicioSesion.html': 'portal-publico',
    'RegistroVoluntario.html': 'registro-brigadista',
    'RegistroOrganizacion.html': 'registro-brigadista',
    'AdminOrganizaciones.html': 'verificar-organizaciones',
    'EquipoOrganizacion.html': 'equipo-organizacion'
  };

  // Lee quién inició sesión
  function leerSesion() {
    try {
      return JSON.parse(localStorage.getItem(CLAVE_SESION) || 'null');
    } catch (e) {
      return null;
    }
  }

  var pagina = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
  var sesion = leerSesion();

  // Agrega el enlace "Equipo" al menú de la organización (copiando el estilo de los otros enlaces)
  if (sesion && sesion.rol === 'organizacion') {
    document.querySelectorAll('nav[data-active-classes]').forEach(function (nav) {
      var modelo = nav.querySelector('a[data-path="panel-organizacion"]');
      if (!modelo || nav.querySelector('a[data-path="equipo-organizacion"]')) return;
      var enlace = modelo.cloneNode(true);
      enlace.setAttribute('data-path', 'equipo-organizacion');
      enlace.removeAttribute('aria-current');
      var icono = enlace.querySelector('.material-symbols-outlined');
      if (icono) {
        icono.textContent = 'groups';
        Array.prototype.slice.call(enlace.childNodes).forEach(function (n) { if (n.nodeType === 3) n.remove(); });
        enlace.appendChild(document.createTextNode(' Equipo'));
      } else {
        enlace.textContent = 'Equipo';
      }
      modelo.parentNode.appendChild(enlace);
    });
  }

  document.querySelectorAll('nav[data-active-classes]').forEach(function (nav) {
    var claseActiva = nav.getAttribute('data-active-classes');
    var enlaces = Array.prototype.slice.call(nav.querySelectorAll('a[data-path]'));
    var claseInactiva = '';
    enlaces.forEach(function (a) {
      if (!a.hasAttribute('aria-current') && !claseInactiva) claseInactiva = a.className;
    });
    var relleno = claseInactiva.split(' ').filter(function (c) {
      return c.indexOf('px-') === 0 || c.indexOf('py-') === 0;
    }).join(' ');

    enlaces.forEach(function (a) {
      var ruta = a.getAttribute('data-path');
      if (RUTAS[ruta]) a.setAttribute('href', RUTAS[ruta]);

      if (SECCION_DE_PAGINA[pagina] === ruta) {
        a.setAttribute('aria-current', 'page');
        a.className = relleno + ' transition-colors ' + claseActiva;
      } else {
        a.removeAttribute('aria-current');
        if (claseInactiva) a.className = claseInactiva;
      }

      if (sesion && MENU_POR_ROL[sesion.rol] &&
          MENU_INTERNO.indexOf(ruta) !== -1 &&
          MENU_POR_ROL[sesion.rol].indexOf(ruta) === -1) {
        a.style.display = 'none';
      }
      if (ruta === 'publicar-emergencia' && !a.querySelector('*')) a.textContent = 'Crear emergencia';
      // Solo el Jefe crea emergencias
      if (ruta === 'publicar-emergencia' && sesion && sesion.rol === 'organizacion' && sesion.cargo && sesion.cargo !== 'Jefe') {
        a.style.display = 'none';
      }
    });
  });

  var NOMBRE_ROL = { voluntario: 'Voluntario', organizacion: 'Organización', admin: 'Administrador' };

  // Foto de perfil neutra: ícono de persona + nombre y rol de quien inició sesión
  var avatar = document.querySelector('header [data-avatar]');
  if (avatar) {
    var bloque = avatar.parentElement;
    var textos = bloque.querySelectorAll('span:not(.material-symbols-outlined)');
    if (!sesion) {
      bloque.style.display = 'none';
    } else {
      if (textos[0]) textos[0].textContent = sesion.userName || 'Mi cuenta';
      if (textos[1]) textos[1].textContent = NOMBRE_ROL[sesion.rol] || '';

      var perfil = { organizacion: 'PanelOrganizacion.html', voluntario: 'PerfilVoluntariado.html' }[sesion.rol];
      if (perfil) {
        bloque.style.cursor = 'pointer';
        bloque.title = 'Ver mi perfil';
        bloque.addEventListener('click', function () { location.href = perfil; });
      }

      var salir = document.createElement('button');
      salir.type = 'button';
      salir.textContent = 'Cerrar sesión';
      salir.className = 'ml-2 px-3 py-1.5 rounded-lg text-sm font-semibold text-primary hover:bg-surface-container-high';
      salir.addEventListener('click', function (evento) {
        evento.stopPropagation();
        try { localStorage.removeItem(CLAVE_SESION); } catch (err) {}
        fetch('/api/logout', { method: 'POST' })
          .catch(function () {})
          .then(function () { location.href = 'InicioSesion.html'; });
      });
      bloque.parentElement.appendChild(salir);

      var cambiar = document.createElement('button');
      cambiar.type = 'button';
      cambiar.textContent = 'Contraseña';
      cambiar.title = 'Cambiar mi contraseña';
      cambiar.className = 'ml-1 px-3 py-1.5 rounded-lg text-sm font-semibold text-primary hover:bg-surface-container-high';
      cambiar.addEventListener('click', function (evento) {
        evento.stopPropagation();
        abrirCambioContrasena();
      });
      bloque.parentElement.insertBefore(cambiar, salir);
    }
  }

  // Ventana para cambiar la contraseña (función para todos los usuarios)
  function abrirCambioContrasena() {
    var fondo = document.createElement('div');
    fondo.className = 'fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4';
    var caja = document.createElement('form');
    caja.className = 'bg-surface-container-lowest text-on-surface rounded-xl shadow-xl w-full max-w-sm p-6 flex flex-col gap-3';
    var titulo = document.createElement('h2');
    titulo.className = 'text-lg font-bold text-primary';
    titulo.textContent = 'Cambiar contraseña';
    caja.appendChild(titulo);

    var crearCampo = function (texto, nombre) {
      var etiqueta = document.createElement('label');
      etiqueta.className = 'flex flex-col gap-1 text-sm font-semibold';
      etiqueta.textContent = texto;
      var campo = document.createElement('input');
      campo.type = 'password';
      campo.name = nombre;
      campo.required = true;
      campo.maxLength = 72;
      campo.className = 'h-11 px-3 rounded-lg border border-outline-variant bg-surface-container-low font-normal';
      etiqueta.appendChild(campo);
      caja.appendChild(etiqueta);
      return campo;
    };
    var actual = crearCampo('Contraseña actual', 'actual');
    var nueva = crearCampo('Nueva contraseña (8 o más, con letras y números)', 'nueva');
    var repetir = crearCampo('Repite la nueva contraseña', 'repetir');

    var mensaje = document.createElement('p');
    mensaje.className = 'text-sm hidden';
    caja.appendChild(mensaje);

    var botones = document.createElement('div');
    botones.className = 'flex justify-end gap-2 pt-2';
    var cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.textContent = 'Cancelar';
    cancelar.className = 'px-4 py-2 rounded-lg font-semibold text-primary hover:bg-surface-container-high';
    var guardar = document.createElement('button');
    guardar.type = 'submit';
    guardar.textContent = 'Guardar';
    guardar.className = 'px-4 py-2 rounded-lg font-semibold bg-primary text-on-primary';
    botones.appendChild(cancelar);
    botones.appendChild(guardar);
    caja.appendChild(botones);
    fondo.appendChild(caja);
    document.body.appendChild(fondo);
    actual.focus();

    var cerrar = function () { fondo.remove(); };
    var avisar = function (texto, ok) {
      mensaje.textContent = texto;
      mensaje.className = 'text-sm ' + (ok ? 'text-secondary' : 'text-error');
    };
    cancelar.addEventListener('click', cerrar);
    fondo.addEventListener('click', function (e) { if (e.target === fondo) cerrar(); });

    caja.addEventListener('submit', function (e) {
      e.preventDefault();
      if (nueva.value.length < 8 || !/[A-Za-z]/.test(nueva.value) || !/[0-9]/.test(nueva.value)) {
        return avisar('La nueva contraseña debe tener 8 o más caracteres, con letras y números.');
      }
      if (nueva.value !== repetir.value) return avisar('Las contraseñas nuevas no coinciden.');
      guardar.disabled = true;
      fetch('/api/cuenta/contrasena', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actual: actual.value, nueva: nueva.value })
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, datos: d }; }); })
        .then(function (r) {
          if (!r.ok) { guardar.disabled = false; return avisar(r.datos.error || 'No se pudo cambiar la contraseña.'); }
          avisar(r.datos.mensaje || 'Contraseña cambiada.', true);
          setTimeout(cerrar, 1500);
        })
        .catch(function () { guardar.disabled = false; avisar('No hay conexión con el servidor.'); });
    });
  }

  // Ojo para ver u ocultar la contraseña en todos los campos de contraseña
  document.querySelectorAll('input[type="password"]').forEach(function (campo) {
    if (campo.id === 'password' && document.getElementById('toggle-password')) return; // el inicio de sesión ya trae el suyo
    var boton = Array.prototype.find.call(campo.parentElement.querySelectorAll('button'), function (b) {
      return /visibility/.test(b.textContent);
    });
    if (!boton) {
      var envoltura = campo.parentElement;
      if (!envoltura.classList.contains('relative')) {
        envoltura = document.createElement('div');
        envoltura.className = 'relative';
        campo.parentElement.insertBefore(envoltura, campo);
        envoltura.appendChild(campo);
        campo.classList.add('w-full');
      }
      campo.classList.add('pr-10');
      boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded text-on-surface-variant hover:text-on-surface';
      boton.innerHTML = '<span class="material-symbols-outlined text-[20px]">visibility</span>';
      envoltura.appendChild(boton);
    }
    boton.removeAttribute('onclick');
    boton.setAttribute('aria-label', 'Mostrar contraseña');
    boton.addEventListener('click', function () {
      var mostrar = campo.type === 'password';
      campo.type = mostrar ? 'text' : 'password';
      boton.querySelector('.material-symbols-outlined').textContent = mostrar ? 'visibility_off' : 'visibility';
      boton.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
    });
  });

  // Botón de modo oscuro en el encabezado (la elección se guarda en el navegador)
  var zonaDerecha = document.querySelector('header > div > div:last-child');
  if (zonaDerecha) {
    var botonTema = document.createElement('button');
    botonTema.type = 'button';
    botonTema.className = 'boton-tema';
    // Cambia el ícono del botón de modo oscuro (sol o luna)
    var dibujarIcono = function () {
      var oscuro = document.documentElement.classList.contains('oscuro');
      botonTema.innerHTML = '<span class="material-symbols-outlined text-[22px]">' + (oscuro ? 'light_mode' : 'dark_mode') + '</span>';
      botonTema.title = oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
      botonTema.setAttribute('aria-label', botonTema.title);
    };
    botonTema.addEventListener('click', function () {
      var oscuro = document.documentElement.classList.toggle('oscuro');
      try { localStorage.setItem('va_tema', oscuro ? 'oscuro' : 'claro'); } catch (e) {}
      dibujarIcono();
    });
    dibujarIcono();
    zonaDerecha.insertBefore(botonTema, zonaDerecha.firstChild);
  }

  // ---------- Campana de notificaciones ----------
  if (sesion && zonaDerecha) {
    var campana = Array.prototype.find.call(document.querySelectorAll('header button'), function (b) {
      return /notifications/.test(b.textContent);
    });
    if (!campana) {
      campana = document.createElement('button');
      campana.type = 'button';
      campana.className = 'relative p-2 rounded-full hover:bg-surface-container-high transition-colors text-on-surface';
      campana.innerHTML = '<span class="material-symbols-outlined text-[24px]">notifications</span>';
      zonaDerecha.insertBefore(campana, zonaDerecha.firstChild);
    }
    campana.classList.add('relative');
    campana.setAttribute('aria-label', 'Notificaciones');
    campana.title = 'Notificaciones';
    Array.prototype.forEach.call(campana.querySelectorAll('span:not(.material-symbols-outlined)'), function (n) { n.remove(); });

    var contador = document.createElement('span');
    contador.className = 'hidden absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error text-[11px] font-bold leading-[18px] text-center';
    campana.appendChild(contador);

    var panel = document.createElement('div');
    panel.className = 'hidden fixed right-3 top-16 z-[60] w-[min(380px,calc(100vw-24px))] max-h-[70vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface shadow-xl';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Notificaciones');
    document.body.appendChild(panel);

    var limpiar = function (texto) {
      var div = document.createElement('div');
      div.textContent = texto == null ? '' : String(texto);
      return div.innerHTML;
    };

    // Dice hace cuánto llegó la notificación
    var haceCuanto = function (fecha) {
      var minutos = Math.round((Date.now() - new Date(String(fecha).replace(' ', 'T')).getTime()) / 60000);
      if (minutos < 1) return 'recién';
      if (minutos < 60) return 'hace ' + minutos + ' min';
      if (minutos < 1440) return 'hace ' + Math.round(minutos / 60) + ' h';
      return 'hace ' + Math.round(minutos / 1440) + ' d';
    };

    // Dibuja la lista de notificaciones dentro del panel
    var dibujarNotificaciones = function (datos) {
      var lista = datos.notificaciones || [];
      contador.textContent = datos.sin_leer > 9 ? '9+' : String(datos.sin_leer || '');
      contador.classList.toggle('hidden', !datos.sin_leer);
      panel.innerHTML = '<div class="sticky top-0 bg-surface-container-lowest px-4 py-3 border-b border-outline-variant font-semibold">Notificaciones</div>' +
        (lista.length ? lista.map(function (n) {
          var enlaceSeguro = /^[A-Za-z]+\.html(\?id=\d+)?$/.test(n.enlace || '') ? n.enlace : null;
          var etiqueta = enlaceSeguro ? 'a href="' + limpiar(enlaceSeguro) + '"' : 'div';
          return '<' + etiqueta + ' class="block px-4 py-3 border-b border-outline-variant/60 hover:bg-surface-container-low ' + (n.leida ? '' : 'bg-primary/5') + '">' +
            '<div class="flex items-start gap-2">' + (n.leida ? '' : '<span class="mt-1.5 h-2 w-2 rounded-full bg-error shrink-0"></span>') +
            '<div><p class="text-sm font-semibold">' + limpiar(n.titulo) + '</p>' +
            '<p class="text-sm text-on-surface-variant">' + limpiar(n.mensaje) + '</p>' +
            '<p class="text-xs text-outline mt-1">' + haceCuanto(n.fecha) + '</p></div></div></' + etiqueta.split(' ')[0] + '>';
        }).join('') : '<p class="px-4 py-6 text-sm text-on-surface-variant text-center">No tienes notificaciones.</p>');
    };

    // Pide las notificaciones al servidor
    var cargarNotificaciones = function () {
      return fetch('/api/notificaciones', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (datos) { if (datos) dibujarNotificaciones(datos); })
        .catch(function () {});
    };

    campana.addEventListener('click', function (evento) {
      evento.stopPropagation();
      var abrir = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !abrir);
      if (abrir && !contador.classList.contains('hidden')) {
        fetch('/api/notificaciones/leidas', { method: 'POST', credentials: 'same-origin' })
          .then(function () { contador.classList.add('hidden'); })
          .catch(function () {});
      }
      if (!abrir) cargarNotificaciones();
    });
    document.addEventListener('click', function (evento) {
      if (!panel.contains(evento.target)) panel.classList.add('hidden');
    });

    cargarNotificaciones();
    setInterval(cargarNotificaciones, 60000);
  }
})();
