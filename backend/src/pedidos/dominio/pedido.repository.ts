import { Confirmacion, Pedido, Reserva } from './entidades';

export interface PedidoRepository {
  buscarCarrito(idCliente: number): Promise<Pedido | null>;
  buscarPorId(idPedido: number): Promise<Pedido | null>;
  listarPorCliente(idCliente: number): Promise<Pedido[]>;
  buscarReservas(idPedido: number, ahora: Date): Promise<Reserva[]>;
  liberarReservas(idPedido: number): Promise<void>;
  confirmar(datos: Confirmacion): Promise<Pedido>;
  buscarVencidos(ahora: Date): Promise<Pedido[]>;
  // Regresa false si el pedido ya no estaba PENDIENTE_DE_PAGO.
  cancelar(idPedido: number, motivo: string): Promise<boolean>;
}
