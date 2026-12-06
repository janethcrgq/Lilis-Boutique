import { DatosTarjeta, FormaPago, Pago, ResumenDelPedido } from './entidades';

export interface PagoRepository {
  buscarPorId(idPago: number): Promise<Pago | null>;
  buscarPendiente(idPedido: number): Promise<Pago | null>;
  buscarPorFolio(folio: string): Promise<Pago | null>;
  listarTransferenciasPendientes(): Promise<Pago[]>;
  crear(idPedido: number, metodo: FormaPago, monto: number): Promise<Pago>;
  // Lanza PedidoCambioError si el pago ya no estaba PENDIENTE.
  aprobar(idPago: number, tarjeta?: DatosTarjeta): Promise<Pago>;
  rechazar(idPago: number, tarjeta: DatosTarjeta): Promise<Pago>;
  // Administrar Pedidos 2.2.3: el pago queda RECHAZADO con su motivo y se crea
  // uno nuevo PENDIENTE por el mismo monto. Regresa el nuevo; lanza
  // PedidoCambioError si el pago ya no estaba PENDIENTE.
  rechazarTransferencia(idPago: number, motivo: string): Promise<Pago>;
  cancelar(idPago: number): Promise<void>;
  registrarComprobante(
    idPago: number,
    numeroReferencia: string,
    comprobanteURL: string,
  ): Promise<Pago>;
  buscarUltimo(idPedido: number): Promise<Pago | null>;
  buscarResumen(idPedido: number): Promise<ResumenDelPedido | null>;
}
