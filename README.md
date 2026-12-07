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
2. En MySQL Workbench ejecutar `database/MySQL.sql` (crea la base, las tablas y datos de prueba).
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

## Cuentas de prueba

Contraseña de todas: `12345678`

- Voluntaria: camila.valenzuela@correo.cl
- Jefa de organización: contacto@ayudamaipo.cl
- Coordinador: coordinacion@ayudamaipo.cl
- Trabajador: terreno@ayudamaipo.cl
- Administrador: admin@voluntariosenaccion.cl

## Carpetas

- `public/` páginas de la web
- `src/` servidor y rutas de la API
- `database/` script de MySQL y semilla de MongoDB

## Cambios que hicimos al diseño

- **Organización con equipo:** al principio la organización tenía una sola cuenta. Lo cambiamos porque en una organización trabajan varias personas. Ahora cada persona tiene su propia cuenta y un cargo (Jefe, Coordinador o Trabajador) que define qué puede hacer: publicar emergencias, aceptar voluntarios o administrar el equipo. Quien registra la organización queda como Jefe.
- **Encargado por emergencia:** cada emergencia tiene una persona del equipo a cargo en terreno, para que el voluntario sepa con quién hablar.
- **Habilidades por tarea:** una emergencia se divide en tareas (por ejemplo cocina o primeros auxilios) y cada tarea pide su propia habilidad, en vez de pedirlas para toda la emergencia.
- **Solo Región Metropolitana:** para el piloto la región quedó fija y solo se elige la comuna (las 52 de la RM).
- **Ficha médica aparte y opcional:** son datos sensibles, así que van en su propia tabla y la organización solo los ve de los voluntarios aceptados.
- **MongoDB:** guarda las preguntas extra que cada emergencia agrega al postular, las respuestas de los voluntarios y la auditoría de los inicios de sesión.
- **Nivel crítico:** además de baja, media y alta, una emergencia puede ser crítica. Al publicarla se avisa por correo a todos los voluntarios.
- **Borradores:** una emergencia se puede guardar como borrador y publicarse después. El panel las separa en Publicadas y Borradores.
- **Fuera del MVP por tiempo:** campañas solidarias y la subida de documentos de la organización. Quedan como trabajo futuro.

## Estado

Sprint 1 terminado: base de datos, servidor e inicio de sesión.
Sprint 2 en curso: registro y verificación de organizaciones (T04) y publicar emergencias (T05) listos. Faltan postular (T07) y aceptar/rechazar (T08).
