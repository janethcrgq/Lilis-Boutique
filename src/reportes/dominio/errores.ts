import {
  DatoInvalidoError,
  ServicioNoDisponibleError,
} from '../../comun/errores';

export class RangoInvalidoError extends DatoInvalidoError {
  constructor(motivo: string) {
    super(motivo);
  }
}

export class BaseDeDatosNoDisponibleError extends ServicioNoDisponibleError {
  constructor() {
    super('No se pudo generar el reporte, intenta de nuevo');
  }
}
