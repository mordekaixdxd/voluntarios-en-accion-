// Protecciones generales del servidor.

// Límite de peticiones por IP (en memoria, sin librerías extra)
function limitarPeticiones({ maximo, minutos, mensaje }) {
  const registros = new Map();
  setInterval(() => {
    const ahora = Date.now();
    for (const [ip, datos] of registros) if (datos.reinicio < ahora) registros.delete(ip);
  }, 60 * 1000).unref();

  return (req, res, next) => {
    const ahora = Date.now();
    let datos = registros.get(req.ip);
    if (!datos || datos.reinicio < ahora) {
      datos = { cantidad: 0, reinicio: ahora + minutos * 60 * 1000 };
      registros.set(req.ip, datos);
    }
    datos.cantidad++;
    if (datos.cantidad > maximo) {
      res.set('Retry-After', Math.ceil((datos.reinicio - ahora) / 1000));
      return res.status(429).json({ error: mensaje || 'Demasiados intentos. Espera unos minutos.' });
    }
    next();
  };
}

// Las peticiones que cambian datos deben venir desde nuestra propia página
function revisarOrigen(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origen = req.get('origin') || req.get('referer');
  if (!origen) return next();
  try {
    if (new URL(origen).host === req.get('host')) return next();
  } catch (error) {}
  return res.status(403).json({ error: 'Origen no permitido' });
}

// Campos del cuerpo que sí pueden ser listas
const CAMPOS_LISTA = ['tareas', 'preguntas', 'dias_disponibles', 'habilidades', 'limitaciones'];
// Campos que pueden ser un objeto simple (las respuestas del formulario de postulación)
const CAMPOS_OBJETO = ['respuestas'];
// Revisa si un valor es texto, número o verdadero/falso
const esSimple = (valor) => valor === null || ['string', 'number', 'boolean'].includes(typeof valor);
// Revisa si es un objeto con valores simples (como una tarea)
const esObjetoSimple = (valor) => valor && typeof valor === 'object' && !Array.isArray(valor) && Object.values(valor).every(esSimple);

// Evita que manden listas u objetos donde se espera un texto (provocaba errores 500)
function limpiarEntrada(req, res, next) {
  for (const clave of Object.keys(req.query)) {
    const valor = req.query[clave];
    if (Array.isArray(valor)) req.query[clave] = valor[0];
  }
  const cuerpo = req.body;
  if (cuerpo === undefined || cuerpo === null) return next();
  if (typeof cuerpo !== 'object' || Array.isArray(cuerpo)) {
    return res.status(400).json({ error: 'Datos con formato inválido' });
  }
  for (const [clave, valor] of Object.entries(cuerpo)) {
    if (esSimple(valor)) continue;
    if (CAMPOS_OBJETO.includes(clave) && esObjetoSimple(valor)) continue;
    const listaValida = CAMPOS_LISTA.includes(clave) && Array.isArray(valor) &&
      valor.every((item) => esSimple(item) || (['tareas', 'preguntas'].includes(clave) && esObjetoSimple(item)));
    if (!listaValida) return res.status(400).json({ error: 'Datos con formato inválido' });
  }
  next();
}

// Último manejador: nunca muestra detalles internos al usuario
function manejarErrores(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Datos con formato inválido' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Los datos enviados son demasiado grandes' });
  console.error('Error no controlado:', error);
  res.status(500).json({ error: 'Ocurrió un problema. Intenta nuevamente.' });
}

module.exports = { limitarPeticiones, revisarOrigen, limpiarEntrada, manejarErrores };
