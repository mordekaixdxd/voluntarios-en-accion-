// RUT chileno: deja el formato 12345678-9 y revisa el dígito verificador (módulo 11)
function normalizarRut(texto) {
  const limpio = String(texto || '').replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return '';
  return `${limpio.slice(0, -1)}-${limpio.slice(-1)}`;
}

// Revisa si el dígito verificador del RUT es correcto
function rutValido(texto) {
  const rut = normalizarRut(texto);
  const [cuerpo, dv] = rut.split('-');
  if (!cuerpo || cuerpo.length < 7 || cuerpo.length > 8) return false;
  if (/^(\d)\1+$/.test(cuerpo)) return false; // 11.111.111-1 y parecidos: cumplen el módulo 11 pero no son reales

  let suma = 0;
  let multiplo = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * multiplo;
    multiplo = multiplo === 7 ? 2 : multiplo + 1;
  }
  const resto = 11 - (suma % 11);
  const esperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
  return esperado === dv;
}

module.exports = { normalizarRut, rutValido };
