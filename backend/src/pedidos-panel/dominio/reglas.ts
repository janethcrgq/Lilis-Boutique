import type { EstadoPago } from '../../pagos/dominio/entidades';
import type {
  Accion,
  CambioDePagoAlCancelar,
  DatosDelPedido,
  PagoDelPanel,
} from './entidades';

// Requerimiento 3.3: ENVIADO, ENTREGADO y CANCELADO ya no se cancelan.
export function sePuedeCancelar(pedido: DatosDelPedido): boolean {
  return (
    pedido.estadoPedido === 'PENDIENTE_DE_PAGO' ||
    pedido.estadoPedido === 'PAGADO'
  );
}

// 2.2.7 paso 6: PENDIENTE pasa a CANCELADO y APROBADO a REEMBOLSADO.
export function estadoPagoAlCancelar(
  pago: PagoDelPanel | null,
): CambioDePagoAlCancelar | null {
  if (!pago) {
    return null;
  }
  const nuevos: Partial<
    Record<EstadoPago, CambioDePagoAlCancelar['nuevoEstado']>
  > = {
    PENDIENTE: 'CANCELADO',
    APROBADO: 'REEMBOLSADO',
  };
  const nuevoEstado = nuevos[pago.estadoPago];
  return nuevoEstado
    ? { idPago: pago.idPago, estadoActual: pago.estadoPago, nuevoEstado }
    : null;
}

export function esperaRevisionDeTransferencia(pedido: DatosDelPedido): boolean {
  const pago = pedido.pago;
  return (
    pedido.estadoPedido === 'PENDIENTE_DE_PAGO' &&
    pago?.metodo === 'TRANSFERENCIA' &&
    pago.estadoPago === 'PENDIENTE' &&
    Boolean(pago.comprobanteURL)
  );
}

// Paso 4 del flujo basico: los botones validos segun el estado del pedido,
// su forma de pago y su forma de entrega (requerimiento 3.3).
export function accionesValidas(pedido: DatosDelPedido): Accion[] {
  const acciones: Accion[] = [];
  const pago = pedido.pago;

  if (esperaRevisionDeTransferencia(pedido)) {
    acciones.push('APROBAR_PAGO', 'RECHAZAR_PAGO');
  }
  if (
    pedido.estadoPedido === 'PENDIENTE_DE_PAGO' &&
    pago?.metodo === 'CONTRA_ENTREGA' &&
    pago.estadoPago === 'PENDIENTE'
  ) {
    acciones.push('COBRAR_Y_ENTREGAR');
  }
  if (pedido.estadoPedido === 'PAGADO') {
    acciones.push(
      pedido.metodoEntrega === 'RECOGER_EN_BOUTIQUE'
        ? 'ENTREGAR'
        : 'GESTIONAR_ENVIO',
    );
  }
  if (sePuedeCancelar(pedido)) {
    acciones.push('CANCELAR');
  }
  return acciones;
}
