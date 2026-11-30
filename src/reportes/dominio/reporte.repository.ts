import { PagoDelReporte } from './entidades';

export interface ReporteRepository {
  pagosAprobadosEntre(inicio: Date, fin: Date): Promise<PagoDelReporte[]>;
}
