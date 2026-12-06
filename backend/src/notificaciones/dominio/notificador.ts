// Avisos por correo del CU Realizar Pedido (requerimiento 3.5) y del CU
// Administrar Pedidos (requerimiento 3.4).
// El service no sabe si detras hay un servicio de correo real o solo el log.
export interface Notificador {
  // A la clienta, cuando su pago queda aprobado y el pedido pasa a PAGADO.
  pagoAprobado(
    idCliente: number,
    numPedido: string,
    monto: number,
  ): Promise<void>;

  // A la clienta, al confirmar con transferencia o contra entrega.
  comprobantePreliminar(
    idCliente: number,
    numPedido: string,
    monto: number,
    instrucciones: string,
  ): Promise<void>;

  // A la clienta, cuando su pedido se cancela: porque vencio sin pago
  // (Realizar Pedido 2.2.10) o porque lo cancelo la boutique (Administrar Pedidos 2.2.7).
  pedidoCancelado(
    idCliente: number,
    numPedido: string,
    motivo: string,
  ): Promise<void>;

  // A la clienta, cuando la boutique rechaza su transferencia (Administrar Pedidos 2.2.3).
  pagoRechazado(
    idCliente: number,
    numPedido: string,
    motivo: string,
    fechaLimitePago: Date | null,
  ): Promise<void>;

  // A la clienta, cuando recoge su pedido en la boutique (Administrar Pedidos 2.2.4 y 2.2.5).
  comprobanteCompra(
    idCliente: number,
    numPedido: string,
    total: number,
  ): Promise<void>;

  // A la boutique (Duena y Vendedora), cuando entra un pedido nuevo.
  nuevoPedido(
    numPedido: string,
    total: number,
    metodoEntrega: string,
  ): Promise<void>;
}
