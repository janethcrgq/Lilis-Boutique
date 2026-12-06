import { Inject, Injectable } from '@nestjs/common';
import type { AlmacenamientoImagenes } from './dominio/almacenamiento-imagenes';
import { ImagenNoValidaError } from './dominio/errores';
import { ALMACENAMIENTO_IMAGENES } from './catalogo.tokens';

export const MAXIMO_BYTES = 5 * 1024 * 1024; // 5 MB (requerimiento 3.3)

// Tipos permitidos, su extension y como empieza el archivo por dentro.
// Se revisa el contenido porque el tipo lo manda el navegador y se puede cambiar.
const TIPOS: Record<string, { extension: string; firma: (b: Buffer) => boolean }> = {
  'image/jpeg': {
    extension: '.jpg',
    firma: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  'image/png': {
    extension: '.png',
    firma: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  'image/webp': {
    extension: '.webp',
    firma: (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  },
};

export interface ArchivoSubido {
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class ImagenesService {
  constructor(
    @Inject(ALMACENAMIENTO_IMAGENES)
    private readonly almacenamiento: AlmacenamientoImagenes,
  ) {}

  // Paso 8 y flujo 2.2.6: la pagina sube la imagen en cuanto la eligen
  // y se queda solo con la URL.
  async subir(archivo: ArchivoSubido | undefined): Promise<{ imagenURL: string }> {
    if (!archivo || archivo.size === 0) {
      throw new ImagenNoValidaError('Selecciona una imagen');
    }
    const tipo = TIPOS[archivo.mimetype];
    if (!tipo || !tipo.firma(archivo.buffer)) {
      throw new ImagenNoValidaError('Solo se aceptan imágenes JPG, PNG o WEBP');
    }
    if (archivo.size > MAXIMO_BYTES) {
      const mb = (archivo.size / (1024 * 1024)).toFixed(1);
      throw new ImagenNoValidaError(`La imagen pesa ${mb} MB; el máximo es 5 MB`);
    }
    const imagenURL = await this.almacenamiento.guardar(archivo.buffer, tipo.extension);
    return { imagenURL };
  }
}
