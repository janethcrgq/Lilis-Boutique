import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { basename, join } from 'path';
import { AlmacenamientoImagenes } from '../dominio/almacenamiento-imagenes';

const CARPETA = join(process.cwd(), 'uploads', 'productos');
const PREFIJO_URL = '/uploads/productos/';

// Guarda las imagenes en uploads/productos del servidor; main.ts las
// publica en /uploads. Si despues se usa un servicio en la nube, solo cambia esto.
@Injectable()
export class AlmacenamientoLocal implements AlmacenamientoImagenes {
  async guardar(contenido: Buffer, extension: string): Promise<string> {
    await mkdir(CARPETA, { recursive: true });
    const nombre = `producto-${randomUUID()}${extension}`;
    await writeFile(join(CARPETA, nombre), contenido);
    return `${PREFIJO_URL}${nombre}`;
  }

  async eliminar(url: string): Promise<void> {
    if (!url.startsWith(PREFIJO_URL)) {
      return;
    }
    // basename evita que una URL con ../ borre algo fuera de la carpeta.
    await unlink(join(CARPETA, basename(url))).catch(() => undefined);
  }
}
