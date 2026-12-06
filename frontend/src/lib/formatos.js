// pesos(1956) -> '$1,956.00'
export function pesos(n) {
  return '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// talla('T25_5') -> '25.5', talla('UNITALLA') -> 'Unitalla'
export function talla(t) {
  if (t === 'UNITALLA') {
    return 'Unitalla';
  }
  return t.replace('T', '').replace('_', '.');
}

// fecha(pedido.fecha) -> '25/10/26, 18:30'
export function fecha(valor) {
  return new Date(valor).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

// fechaHora(valor) -> '25/10/2026 · 18:30'; con separador ' ' -> '25/10/2026 18:30'
export function fechaHora(valor, separador = ' · ') {
  if (!valor) {
    return '—';
  }
  const f = new Date(valor);
  const dia = f.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const hora = f.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${dia}${separador}${hora}`;
}

// 'prenda' o 'prendas' segun cuantas
export function prendas(n) {
  return n === 1 ? '1 prenda' : `${n} prendas`;
}
