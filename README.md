# Voluntarios en Acción (V.A)

Proyecto Integrado TIHV43 - INACAP Santiago Centro.
Integrantes: Jhanpiero Alfaro y Jesús Cartes.

Página web para conectar voluntarios con organizaciones (fundaciones, ONG, municipalidades y juntas de vecinos) cuando ocurre una emergencia. El piloto es solo para la Región Metropolitana.

## Tecnologías

- HTML, CSS (Tailwind) y JavaScript
- Node.js con Express
- MySQL (datos principales)
- MongoDB Atlas (formularios de cada emergencia y auditoría)

## Cómo ejecutarlo

1. Instalar Node.js y MySQL Server 8.
2. En MySQL Workbench ejecutar `database/MySQL.sql` (crea la base y las tablas vacías, solo con comunas, habilidades, cargos, tipos de emergencia y la cuenta del administrador). Si se quieren datos de ejemplo, ejecutar después `database/datos_prueba.sql`.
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

## Cuentas

La base parte vacía, con una sola cuenta: el administrador de la página (`admin@voluntariosenaccion.cl`, contraseña inicial `12345678`), que verifica las organizaciones. Voluntarios y organizaciones se registran desde la página, y el Jefe de cada organización crea las cuentas de su equipo.

Con `datos_prueba.sql` se agregan cuentas de ejemplo (contraseña `12345678`): camila.valenzuela@correo.cl (voluntaria), contacto@ayudamaipo.cl (Jefa), coordinacion@ayudamaipo.cl (Administrador) y terreno@ayudamaipo.cl (Trabajador).

## Carpetas

- `public/` páginas de la web
- `src/` servidor y rutas de la API
- `database/` script de MySQL, datos de prueba opcionales y semilla de MongoDB

## Cambios que hicimos al diseño

- **Organización con equipo:** al principio la organización tenía una sola cuenta. Lo cambiamos porque en una organización trabajan varias personas. Ahora cada persona tiene su propia cuenta y un cargo (Jefe, Administrador o Trabajador). Quien registra la organización queda como Jefe, y es él quien crea las cuentas de su equipo con su cargo y sus habilidades (la persona queda integrada de inmediato, sin invitación).
- **Encargado y revisión de emergencias:** solo el Jefe crea emergencias y elige un encargado (Jefe o Administrador). La emergencia queda "en revisión" hasta que ese encargado la revisa y la publica, o la devuelve con un comentario.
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
