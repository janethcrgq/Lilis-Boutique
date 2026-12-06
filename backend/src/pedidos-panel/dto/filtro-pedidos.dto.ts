import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { FILTROS_ESTADO } from '../dominio/entidades';
import type { FiltroEstado } from '../dominio/entidades';

// GET /boutique/pedidos?estado=por-atender&buscar=LB-000128&pagina=1
export class FiltroPedidosDto {
  @IsOptional()
  @IsIn(FILTROS_ESTADO)
  estado?: FiltroEstado;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  buscar?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  pagina?: number;
}
