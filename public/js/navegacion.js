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
    'verificar-organizaciones': 'AdminOrganizaciones.html'
  };

  var MENU_INTERNO = ['explorar-emergencias', 'mis-emergencias', 'panel-organizacion', 'publicar-emergencia', 'verificar-organizaciones'];
  var MENU_POR_ROL = {
    voluntario: ['explorar-emergencias', 'mis-emergencias'],
    organizacion: ['explorar-emergencias', 'panel-organizacion', 'publicar-emergencia'],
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
    'AdminOrganizaciones.html': 'verificar-organizaciones'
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
    }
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
})();
