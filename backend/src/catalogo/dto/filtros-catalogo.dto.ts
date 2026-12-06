import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

// GET /boutique/productos?nombre=vestido&idCategoria=1 (flujo 2.2.3)
export class FiltrosCatalogoDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nombre?: string;

  @IsOptional()
  @IsInt({ message: 'La categoría debe ser un número' })
  idCategoria?: number;
}
