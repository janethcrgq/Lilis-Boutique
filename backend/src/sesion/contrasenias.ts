import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

// Las contrasenias nunca se guardan tal cual: se guarda su hash con scrypt
// (viene con Node, no hace falta instalar nada) y una sal al azar.
// Formato en Usuario.contraseniaHash: scrypt$<sal en hex>$<hash en hex>

const scryptAsync = promisify(scrypt) as (texto: string, sal: Buffer, largo: number) => Promise<Buffer>;
const LARGO = 64;

export async function cifrarContrasenia(texto: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await scryptAsync(texto, sal, LARGO);
  return `scrypt$${sal.toString('hex')}$${hash.toString('hex')}`;
}

// Un hash con otro formato (por ejemplo 'pendiente') nunca coincide.
export async function contraseniaCorrecta(texto: string, guardada: string): Promise<boolean> {
  const [tipo, sal, hash] = guardada.split('$');
  if (tipo !== 'scrypt' || !sal || !hash) {
    return false;
  }
  const esperado = Buffer.from(hash, 'hex');
  const calculado = await scryptAsync(texto, Buffer.from(sal, 'hex'), esperado.length);
  return esperado.length === calculado.length && timingSafeEqual(esperado, calculado);
}
