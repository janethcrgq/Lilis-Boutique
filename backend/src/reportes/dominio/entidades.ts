export type TipoPeriodo = 'dia' | 'semana' | 'mes' | 'rango';
export type FormaPago = 'TARJETA' | 'TRANSFERENCIA' | 'CONTRA_ENTREGA';
export type MetodoEntrega = 'DOMICILIO' | 'RECOGER_EN_BOUTIQUE';

// Una prenda del pedido, para sacar categorias y tallas mas vendidas.
export interface PrendaVendida {
  categoria: string;
  talla: string; // 'M', '23.5'
  cantidad: number;
  importe: number;
}

// Un pago aprobado con lo que se muestra en la tabla del reporte.
export interface PagoDelReporte {
  idPedido: number;
  folio: string;
  fechaAprobacion: Date;
  idCliente: number;
  clienta: string;
  formaPago: FormaPago;
  metodoEntrega: MetodoEntrega | null;
  subtotal: number;
  costoEnvio: number;
  monto: number;
  // Solo en transferencias: la captura que subio la clienta.
  comprobanteURL: string | null;
  prendas: PrendaVendida[];
}

// Pedido confirmado que la clienta todavia no paga (no es ingreso).
export interface PedidoSinPagar {
  idPedido: number;
  folio: string;
  clienta: string;
  total: number;
  formaPago: FormaPago | null;
  fechaLimitePago: Date | null;
  // Transferencia con captura subida que la Duena aun no revisa.
  subioComprobante: boolean;
}

export interface IngresoPorForma {
  forma: FormaPago;
  monto: number;
  porcentaje: number;
}

export interface IngresoPorDia {
  fecha: string; // 2026-11-23
  monto: number;
  pedidos: number;
  porForma: Record<FormaPago, number>;
}

export interface ClientaFrecuente {
  idCliente: number;
  clienta: string;
  pedidos: number;
  gastado: number;
  promedio: number;
}

export interface CategoriaVendida {
  categoria: string;
  piezas: number;
  monto: number;
}

export interface TallaVendida {
  talla: string;
  piezas: number;
}

export interface ReporteIngresos {
  tipo: TipoPeriodo;
  inicio: Date;
  fin: Date;
  total: number;
  pedidosPagados: number;
  promedio: number;
  ventaPrendas: number;
  costosEnvio: number;
  porFormaPago: IngresoPorForma[];
  porDia: IngresoPorDia[];
  pedidos: PagoDelReporte[];
  clientas: ClientaFrecuente[];
  categorias: CategoriaVendida[];
  tallas: TallaVendida[];
  sinPagar: PedidoSinPagar[];
}
