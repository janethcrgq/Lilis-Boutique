import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

// Rechazar pago (2.2.3) y cancelar pedido (2.2.7): el motivo es obligatorio.
export class MotivoDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Escribe el motivo' })
  @MaxLength(300, { message: 'El motivo puede tener hasta 300 caracteres' })
  motivo!: string;
}
