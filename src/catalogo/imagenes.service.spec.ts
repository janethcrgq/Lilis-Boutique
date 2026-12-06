import { ImagenesService, MAXIMO_BYTES } from './imagenes.service';
import type { AlmacenamientoImagenes } from './dominio/almacenamiento-imagenes';
import { ImagenNoValidaError } from './dominio/errores';

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

describe('ImagenesService (flujo 2.2.6)', () => {
  let almacenamiento: jest.Mocked<AlmacenamientoImagenes>;
  let servicio: ImagenesService;

  beforeEach(() => {
    almacenamiento = {
      guardar: jest.fn().mockResolvedValue('/uploads/productos/producto-1.jpg'),
      eliminar: jest.fn(),
    };
    servicio = new ImagenesService(almacenamiento);
  });

  it.each([
    ['image/jpeg', JPG, '.jpg'],
    ['image/png', PNG, '.png'],
    ['image/webp', WEBP, '.webp'],
  ])('guarda %s y regresa su URL', async (mimetype, buffer, extension) => {
    await expect(servicio.subir({ mimetype, size: buffer.length, buffer })).resolves.toEqual({ imagenURL: '/uploads/productos/producto-1.jpg' });
    expect(almacenamiento.guardar.mock.calls).toContainEqual([buffer, extension]);
  });

  it('rechaza un formato que no es JPG, PNG o WEBP', async () => {
    const gif = Buffer.from('GIF89a....');
    await expect(servicio.subir({ mimetype: 'image/gif', size: gif.length, buffer: gif })).rejects.toBeInstanceOf(ImagenNoValidaError);
    expect(almacenamiento.guardar.mock.calls).toHaveLength(0);
  });

  it('rechaza un archivo que dice ser JPG pero no lo es', async () => {
    const pdf = Buffer.from('%PDF-1.4');
    await expect(servicio.subir({ mimetype: 'image/jpeg', size: pdf.length, buffer: pdf })).rejects.toBeInstanceOf(ImagenNoValidaError);
  });

  it('rechaza una imagen de mas de 5 MB', async () => {
    await expect(servicio.subir({ mimetype: 'image/jpeg', size: MAXIMO_BYTES + 1, buffer: JPG })).rejects.toThrow('máximo es 5 MB');
    expect(almacenamiento.guardar.mock.calls).toHaveLength(0);
  });

  it('rechaza cuando no llega archivo', async () => {
    await expect(servicio.subir(undefined)).rejects.toBeInstanceOf(ImagenNoValidaError);
  });
});
