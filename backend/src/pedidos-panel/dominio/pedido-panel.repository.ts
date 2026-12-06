import type { EstadoPedido } from '../../pedidos/dominio/entidades';
import type {
  CambioDePagoAlCancelar,
  DatosDelPedido,
  FiltroPedidos,
  PedidoDelPanel,
} from './entidades';

// Cada metodo que cambia algo lo hace en una sola transaccion y solo si el
// pedido y el pago siguen en el estado esperado (requerimiento 3.2).
// Si no, no cambia nada y regresa false.
export interface PedidoPanelRepository {
  listar(
    filtro: FiltroPedidos,
  ): Promise<{ pedidos: PedidoDelPanel[]; total: number }>;

  buscarDetalle(idPedido: number): Promise<DatosDelPedido | null>;

  // 2.2.4: pago PENDIENTE -> APROBADO y pedido PENDIENTE_DE_PAGO -> ENTREGADO.
  cobrarYEntregar(idPago: number, idPedido: number): Promise<boolean>;

  // 2.2.5: pedido PAGADO (para recoger) -> ENTREGADO.
  marcarEntregado(idPedido: number): Promise<boolean>;

  // 2.2.7: regresa las piezas al inventario, cambia el pago y deja el
  // pedido CANCELADO con su motivo.
  cancelarConMotivo(
    idPedido: number,
    estadoActual: EstadoPedido,
    motivo: string,
    pago: CambioDePagoAlCancelar | null,
  ): Promise<boolean>;
}
