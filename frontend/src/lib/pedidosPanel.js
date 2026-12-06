// Textos del CU Administrar Pedidos que usan la lista y el detalle del panel.

export const ESTADOS_PEDIDO = {
  PENDIENTE_DE_PAGO: { texto: 'Pendiente de pago', clase: 'pendiente' },
  PAGADO: { texto: 'Pagado', clase: 'pagado' },
  ENVIADO: { texto: 'Enviado', clase: 'revision' },
  ENTREGADO: { texto: 'Entregado', clase: 'pagado' },
  CANCELADO: { texto: 'Cancelado', clase: 'cancelado' },
};

export const ESTADOS_PAGO = {
  PENDIENTE: { texto: 'Pendiente', clase: 'pendiente' },
  APROBADO: { texto: 'Aprobado', clase: 'pagado' },
  RECHAZADO: { texto: 'Rechazado', clase: 'cancelado' },
  CANCELADO: { texto: 'Cancelado', clase: 'cancelado' },
  REEMBOLSADO: { texto: 'Reembolsado', clase: 'revision' },
};

export const FORMAS_PAGO = {
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
  CONTRA_ENTREGA: 'Pago en boutique',
};

export const ESTADOS_ENVIO = {
  PREPARANDO: 'Preparando',
  EN_CAMINO: 'En camino',
  ENTREGADO: 'Entregado',
};

export function entrega(metodo) {
  return metodo === 'RECOGER_EN_BOUTIQUE' ? 'Recoger en boutique' : 'A domicilio';
}

// Pestanas de la lista (2.2.1); el valor es el que entiende GET /boutique/pedidos.
export const PESTANAS = [
  { valor: 'por-atender', texto: 'Por atender' },
  { valor: 'PENDIENTE_DE_PAGO', texto: 'Pendientes de pago' },
  { valor: 'PAGADO', texto: 'Pagados' },
  { valor: 'ENVIADO', texto: 'Enviados' },
  { valor: 'ENTREGADO', texto: 'Entregados' },
  { valor: 'CANCELADO', texto: 'Cancelados' },
  { valor: 'todos', texto: 'Todos' },
];

// Un folio de pago contra entrega: CE-000127 (tambien "ce000127").
export function esFolio(texto) {
  return /^CE-?\d{1,}$/i.test(texto.trim());
}

export function normalizarFolio(texto) {
  const numeros = texto.trim().replace(/^CE-?/i, '');
  return `CE-${numeros.padStart(6, '0')}`;
}

export const SIN_PERMISO = 'Solo el personal de la boutique puede ver los pedidos.';
export const ERROR_GENERAL = 'No se pudo completar la operación, intenta de nuevo.';
export const PEDIDO_CAMBIO = 'Este pedido cambió, revisa su información actualizada.';

// 2.2.11: sin conexion o el servidor fallo (base de datos).
export function esErrorGeneral(error) {
  return error.estado === undefined || error.estado === 0 || error.estado >= 500;
}
