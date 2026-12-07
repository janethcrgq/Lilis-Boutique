import { PagoDelReporte, PedidoSinPagar } from './entidades';

export interface ReporteRepository {
  pagosAprobadosEntre(inicio: Date, fin: Date): Promise<PagoDelReporte[]>;
  pedidosSinPagar(): Promise<PedidoSinPagar[]>;
}
