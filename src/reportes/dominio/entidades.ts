export type TipoPeriodo = 'dia' | 'semana' | 'mes' | 'rango';
export type FormaPago = 'TARJETA' | 'TRANSFERENCIA' | 'CONTRA_ENTREGA';
export type MetodoEntrega = 'DOMICILIO' | 'RECOGER_EN_BOUTIQUE';

// Un pago aprobado con lo que se muestra en la tabla del reporte.
export interface PagoDelReporte {
  folio: string;
  fechaAprobacion: Date;
  clienta: string;
  formaPago: FormaPago;
  metodoEntrega: MetodoEntrega | null;
  subtotal: number;
  costoEnvio: number;
  monto: number;
}

export interface IngresoPorForma {
  forma: FormaPago;
  monto: number;
  porcentaje: number;
}

export interface IngresoPorDia {
  fecha: string; // 2026-11-23
  monto: number;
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
}
