import { IsIn, IsOptional, Matches } from 'class-validator';
import type { TipoPeriodo } from '../dominio/entidades';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE = 'La fecha debe venir como AAAA-MM-DD';

// GET /boutique/reportes/ingresos?tipo=semana&fecha=2026-11-25
// GET /boutique/reportes/ingresos?tipo=rango&desde=2026-11-01&hasta=2026-11-15
export class ReporteIngresosDto {
  @IsIn(['dia', 'semana', 'mes', 'rango'])
  tipo!: TipoPeriodo;

  @IsOptional()
  @Matches(FECHA, { message: MENSAJE })
  fecha?: string;

  @IsOptional()
  @Matches(FECHA, { message: MENSAJE })
  desde?: string;

  @IsOptional()
  @Matches(FECHA, { message: MENSAJE })
  hasta?: string;
}
