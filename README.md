# Voluntarios en Acción (V.A)

Proyecto Integrado TIHV43 - INACAP Santiago Centro.
Integrantes: Jhanpiero Alfaro y Jesús Cartes.

Página web para conectar voluntarios con organizaciones (fundaciones, ONG, municipalidades y juntas de vecinos) cuando ocurre una emergencia. El piloto es solo para la Región Metropolitana.

## Documentación

En la carpeta `docs/`:

- `Manual-de-usuario-Voluntarios-en-Accion.docx`: cómo usar la página (voluntarios, organizaciones y administrador), con capturas.
- `Manual-de-despliegue-Voluntarios-en-Accion.docx`: cómo instalar, configurar y ejecutar.
- `Guia-tecnica-Voluntarios-en-Accion.docx`: cómo funciona por dentro (MySQL, MongoDB, seguridad, rutas).
- `Guia-resumida-Voluntarios-en-Accion.docx`: la misma guía en versión corta, con ejemplos simples de cada parte.

## Tecnologías

- HTML, CSS (Tailwind) y JavaScript
- Node.js con Express
- MySQL (datos principales)
- MongoDB Atlas (formularios de cada emergencia y auditoría)

## Cómo ejecutarlo (rápido, para revisar)

Las bases de datos están en la nube. Solo se necesita Node.js 20.19 o más nuevo (recomendado: la versión LTS) y el archivo `configuracion.env`, que el equipo entrega por un canal privado (no está en GitHub porque tiene contraseñas).

```
git clone <url-del-repositorio>
cd voluntarios-en-accion-
(copiar aquí el archivo configuracion.env recibido)
npm install
npm start
```

Abrir http://localhost:3000 (cuentas en "Cuentas iniciales", contraseña `12345678`).

## Cómo ejecutarlo con bases locales

1. Instalar Node.js (20.19 o más nuevo) y MySQL Server 8.
2. En MySQL Workbench ejecutar `database/MySQL.sql` (crea la base, las tablas, las listas fijas y los usuarios iniciales, sin emergencias).
3. (Opcional) Crear el usuario `va_app` con las líneas comentadas al final de `MySQL.sql`.
4. Copiar `.env.example` como `.env` y completar las contraseñas de MySQL, MongoDB y el correo (ver abajo).
5. En la terminal:

```
npm install
npm run semilla
npm start
```

6. Abrir http://localhost:3000

## Correo de la página

La página manda correos con Gmail: aviso a los voluntarios cuando se publica una emergencia **crítica**, y recordatorio a la organización cuando tiene emergencias en **borrador** (una vez al día).

1. En la cuenta Gmail del proyecto activar la **Verificación en 2 pasos**.
2. Crear una **contraseña de aplicación** (Cuenta de Google → Seguridad → Contraseñas de aplicaciones).
3. En el `.env`: `CORREO_USUARIO` con el Gmail y `CORREO_CONTRASENA` con esa contraseña de 16 letras.

Si se dejan vacías, los correos solo se muestran en la terminal.

## Seguridad

- Contraseñas cifradas con bcrypt y sesiones guardadas en MySQL (tabla `sesion`).
- Límite de intentos: 5 contraseñas malas bloquean ese correo en ese equipo por 15 minutos, y cada equipo tiene un máximo de peticiones de inicio de sesión y registro.
- Las páginas privadas se revisan en el servidor antes de mostrarse.
- Cabeceras de seguridad (helmet con CSP) y los errores no muestran detalles internos.
- En la nube usar `NODE_ENV=production` para que la cookie de sesión solo viaje por HTTPS.
- En cada petición se revisa que la cuenta siga activa: si el administrador rechaza una organización, su equipo pierde el acceso al tiro.
- Cada usuario puede cambiar su contraseña (botón "Contraseña" arriba); al cambiarla se cierran sus otras sesiones.
- Un Trabajador no ve el RUT, el contacto de emergencia ni la ficha médica de los voluntarios (solo el Jefe, los Administradores y el encargado).
- Las horas de un turno solo cuentan dentro del horario de la tarea.
- La base de datos siempre usa la hora de Chile, aunque esté en la nube (la nube viene en hora UTC).
- Dependencias revisadas con `npm audit`: 0 vulnerabilidades conocidas.
- Credenciales fuera del repositorio: `configuracion.env` y `.env` están en `.gitignore`; en GitHub solo están las plantillas (`configuracion.env.example`, `.env.example`). Las contraseñas que llegaron a estar versionadas se **rotaron** (TiDB, Atlas y clave de sesión), así que las que quedan en el historial de Git ya no sirven.

## Cuentas iniciales

Contraseña de todas: `12345678`

- Administrador de la página: admin@voluntariosenaccion.cl
- Voluntarios: camila.valenzuela@correo.cl, diego.munoz@correo.cl, valentina.soto@correo.cl, matias.rojas@correo.cl, fernanda.perez@correo.cl
- Fundación Ayuda Maipo: contacto@ayudamaipo.cl (Jefa), coordinacion@ayudamaipo.cl (Administrador), terreno@ayudamaipo.cl (Trabajador)
- Junta de Vecinos Villa Los Aromos: jjvv.losaromos@correo.cl (Jefa), admin.losaromos@correo.cl (Administrador), apoyo.losaromos@correo.cl (Trabajadora)

`MySQL.sql` no trae emergencias: el Jefe las crea y el Administrador las revisa y publica.

## Datos de prueba (opcional)

`database/datos_prueba.sql` agrega más cuentas y emergencias para probar todo. Se ejecuta en Workbench **después** de `MySQL.sql` (se puede volver a ejecutar: borra y crea de nuevo los datos de prueba). Las fechas se calculan desde el día en que se ejecuta. Después, `npm run semilla` agrega las preguntas extra en MongoDB.

- Voluntarios nuevos: javiera.contreras, sebastian.navarro, antonia.silva, benjamin.torres, catalina.herrera, joaquin.espinoza, isidora.fuentes, tomas.bravo (todos @correo.cl)
- Fundación Manos Solidarias: contacto@ (Jefa), coordinacion@ (Administrador), voluntariado@ (Trabajadora) @manossolidarias.cl
- ONG Alerta Cordillera: jefatura@ (Jefe), operaciones@ (Administradora), brigada@ (Trabajador) @alertacordillera.cl
- Corporación Red de Apoyo Sur: direccion@ (Jefa), gestion@ (Administrador) @redapoyosur.cl — solo emergencias ya terminadas
- vecinosunidos.loprado@correo.cl: organización **pendiente** (para que el administrador la apruebe)
- ayudaanimal.quilicura@correo.cl: organización **rechazada**

| Emergencia | Organización | Estado |
|---|---|---|
| Incendio forestal en San José de Maipo (crítica) | Ayuda Maipo | Activa: aceptados, pendientes y un turno que empieza en 1 hora (Diego puede marcar llegada) |
| Aluvión en El Manzano | Ayuda Maipo | Terminada, con horas registradas |
| Limpieza de canales en Pirque | Ayuda Maipo | En revisión (la aprueba coordinacion@ayudamaipo.cl) |
| Centro de acopio por temporal de lluvia | Villa Los Aromos | Activa |
| Operativo de invierno | Villa Los Aromos | Terminada |
| Incendio urbano en Barrio Yungay | Manos Solidarias | Activa |
| Ola de calor: hidratación en la calle | Manos Solidarias | Terminada |
| Búsqueda de excursionistas en Quebrada de Macul (crítica) | Alerta Cordillera | Activa |
| Simulacro de evacuación por incendio | Alerta Cordillera | En revisión (la aprueba operaciones@alertacordillera.cl) |
| Campaña de invierno 2026 | Alerta Cordillera | Borrador devuelto con comentario |
| Inundación en San Bernardo / Temporal de viento | Red de Apoyo Sur | Terminadas |

Casos especiales: Matías Rojas tiene 2 de 3 advertencias en Ayuda Maipo y Sebastián Navarro está bloqueado en Red de Apoyo Sur por 3 atrasos.

## Carpetas

- `public/` páginas de la web
- `src/` servidor y rutas de la API
- `database/` script de MySQL y semilla de MongoDB

## Cambios que hicimos al diseño

- **Organización con equipo:** al principio la organización tenía una sola cuenta. Lo cambiamos porque en una organización trabajan varias personas. Ahora cada persona tiene su propia cuenta y un cargo (Jefe, Administrador o Trabajador). Quien registra la organización queda como Jefe, y es él quien crea las cuentas de su equipo con su cargo y sus habilidades (la persona queda integrada de inmediato, sin invitación).
- **Encargado y revisión de emergencias:** solo el Jefe crea emergencias y elige como encargado a un Administrador del equipo. La emergencia queda "en revisión" hasta que ese encargado la revisa y la publica, o la devuelve con un comentario.
- **Habilidades por tarea:** una emergencia se divide en tareas (por ejemplo cocina o primeros auxilios) y cada tarea pide su propia habilidad, en vez de pedirlas para toda la emergencia.
- **Solo Región Metropolitana:** para el piloto la región quedó fija y solo se elige la comuna (las 52 de la RM).
- **Ficha médica aparte y opcional:** son datos sensibles, así que van en su propia tabla y la organización solo los ve de los voluntarios aceptados.
- **MongoDB:** guarda las preguntas extra que cada emergencia agrega al postular, las respuestas de los voluntarios y la auditoría de los inicios de sesión.
- **Nivel crítico:** además de baja, media y alta, una emergencia puede ser crítica. Al publicarla se avisa por correo a todos los voluntarios.
- **Borradores:** una emergencia se puede guardar como borrador y enviarse a revisión después. El panel las separa en Publicadas, En revisión y Borradores.
- **Notificaciones en la página:** la campana de arriba avisa de emergencias por revisar, postulaciones nuevas, llegadas y salidas de voluntarios, aceptaciones y advertencias.
- **Llegada y salida del voluntario:** el voluntario aceptado marca su llegada y su salida desde "Mis emergencias"; al encargado de la emergencia le llega cada una como notificación.
- **Advertencias por atraso:** si el voluntario llega más de 15 minutos tarde, recibe una advertencia por correo. A la tercera advertencia en una organización queda retirado y no puede postular más a sus emergencias.
- **Registro de organización más corto:** RUT, tipo, razón social, nombre, nombre ficticio, dirección, comuna, celular, Gmail y nombre y RUT del Jefe.
- **Fuera del MVP por tiempo:** campañas solidarias y la subida de documentos de la organización. Quedan como trabajo futuro.

## Estado

Sprint 1 terminado: base de datos, servidor e inicio de sesión.
Sprint 2 terminado: registro y verificación de organizaciones (T04), publicar emergencias con revisión (T05), postular (T07), aceptar o rechazar (T08) y registro de horas con advertencias (T10). Se agregaron los cambios pedidos en la revisión del 9 de diciembre: equipo, revisión de emergencias, notificaciones y advertencias por atraso.
