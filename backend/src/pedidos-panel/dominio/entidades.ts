import type { EstadoPago, FormaPago } from '../../pagos/dominio/entidades';
import type {
  EstadoPedido,
  MetodoEntrega,
} from '../../pedidos/dominio/entidades';

// Pestanas de la lista (2.2.1). "por-atender" son PENDIENTE_DE_PAGO y PAGADO.
export const FILTROS_ESTADO = [
  'por-atender',
  'PENDIENTE_DE_PAGO',
  'PAGADO',
  'ENVIADO',
  'ENTREGADO',
  'CANCELADO',
  'todos',
] as const;

export type FiltroEstado = (typeof FILTROS_ESTADO)[number];

export interface FiltroPedidos {
  estado: FiltroEstado;
  // Numero de pedido, nombre de la clienta o folio de pago.
  buscar: string | null;
  pagina: number;
  porPagina: number;
}

// Un renglon de la lista (paso 2 del flujo basico).
export interface PedidoDelPanel {
  idPedido: number;
  numPedido: string | null;
  fecha: Date;
  clienta: string;
  total: number;
  metodoEntrega: MetodoEntrega | null;
  formaPago: FormaPago | null;
  estadoPago: EstadoPago | null;
  estadoPedido: EstadoPedido;
}

export interface PaginaDePedidos {
  pedidos: PedidoDelPanel[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
}

export interface PrendaDelPanel {
  nombre: string;
  categoria: string;
  talla: string;
  color: string;
  cantidad: number;
  precioUnitario: number;
  imagenURL: string | null;
}

export interface PagoDelPanel {
  idPago: number;
  metodo: FormaPago;
  estadoPago: EstadoPago;
  monto: number;
  fecha: Date;
  fechaAprobacion: Date | null;
  numeroReferencia: string | null;
  comprobanteURL: string | null;
  folio: string | null;
  motivoRechazo: string | null;
}

export interface EnvioDelPanel {
  direccion: string;
  referencias: string | null;
  zona: string;
  estadoEnvio: string;
  nombreRepartidor: string | null;
  placas: string | null;
}

// Lo que el repositorio lee de un pedido (paso 4 del flujo basico).
export interface DatosDelPedido {
  idPedido: number;
  numPedido: string | null;
  fecha: Date;
  estadoPedido: EstadoPedido;
  metodoEntrega: MetodoEntrega | null;
  fechaLimitePago: Date | null;
  motivoCancelacion: string | null;
  subtotal: number;
  costoEnvio: number;
  total: number;
  clienta: {
    idCliente: number;
    nombre: string;
    correo: string;
    telefono: string | null;
  };
  prendas: PrendaDelPanel[];
  // El pago vigente (el mas reciente).
  pago: PagoDelPanel | null;
  // Los anteriores: rechazados o cancelados al cambiar de forma de pago.
  pagosAnteriores: PagoDelPanel[];
  envio: EnvioDelPanel | null;
}

// Los botones que la pantalla puede activar (paso 4: "solo activa los
// botones validos para el estado del pedido y su forma de pago").
export type Accion =
  | 'APROBAR_PAGO'
  | 'RECHAZAR_PAGO'
  | 'COBRAR_Y_ENTREGAR'
  | 'ENTREGAR'
  | 'GESTIONAR_ENVIO'
  | 'CANCELAR';

export interface DetalleDelPedido extends DatosDelPedido {
  accionesValidas: Accion[];
}

// Como cambia el pago vigente al cancelar (2.2.7 paso 6).
export interface CambioDePagoAlCancelar {
  idPago: number;
  estadoActual: EstadoPago;
  nuevoEstado: Extract<EstadoPago, 'CANCELADO' | 'REEMBOLSADO'>;
}
