import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { TALLAS, type Talla } from '../dominio/entidades';

// Aqui solo se revisa la forma de los datos; las reglas del negocio
// (obligatorios, precio mayor a 0, variantes repetidas...) las revisa CatalogoService.
export class VarianteDto {
  @IsOptional()
  @IsInt({ message: 'idVariante debe ser un número entero' })
  idVariante?: number;

  @IsIn(TALLAS, { message: 'Elige una talla de la lista' })
  talla!: Talla;

  @IsString({ message: 'El color debe ser texto' })
  @MaxLength(40, { message: 'El color puede tener máximo 40 caracteres' })
  color!: string;

  @IsInt({ message: 'La existencia debe ser un número entero' })
  stock!: number;

  @IsOptional()
  @IsString({ message: 'La imagen debe ser una URL' })
  @MaxLength(255, { message: 'La URL de la imagen es muy larga' })
  imagenURL?: string | null;
}

// POST /boutique/productos y PUT /boutique/productos/:id
export class GuardarProductoDto {
  @IsString({ message: 'El nombre debe ser texto' })
  @MaxLength(100, { message: 'El nombre puede tener máximo 100 caracteres' })
  nombre!: string;

  @IsString({ message: 'La descripción debe ser texto' })
  @MaxLength(2000, { message: 'La descripción puede tener máximo 2000 caracteres' })
  descripcion!: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio debe ser un número con máximo 2 decimales' })
  precio!: number;

  @IsInt({ message: 'Elige una categoría' })
  idCategoria!: number;

  @IsArray({ message: 'Faltan las variantes' })
  @ValidateNested({ each: true })
  @Type(() => VarianteDto)
  variantes!: VarianteDto[];
}
