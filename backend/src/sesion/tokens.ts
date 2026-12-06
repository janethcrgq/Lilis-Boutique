import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { Rol } from '../usuarios/dominio/entidades';

// Al iniciar sesion el backend entrega un token firmado y la pagina lo manda
// en cada peticion: Authorization: Bearer <token>.
// El token es "<datos>.<firma>": los datos (id, rol y cuando vence) en base64url
// y la firma HMAC-SHA256 con SESION_SECRETO. Si alguien cambia los datos
// la firma ya no coincide y el token no sirve.

export const DURACION_SESION_MS = 8 * 60 * 60 * 1000;

export interface DatosSesion {
  idUsuario: number;
  rol: Rol;
}

const ROLES: Rol[] = ['CLIENTE', 'DUENA', 'VENDEDORA'];
let secreto = '';

function secretoDeFirma(): string {
  if (!secreto) {
    secreto = process.env.SESION_SECRETO ?? '';
    if (!secreto) {
      secreto = randomBytes(32).toString('hex');
      new Logger('Sesion').warn('Falta SESION_SECRETO en .env: las sesiones se cierran cada vez que se reinicia el servidor.');
    }
  }
  return secreto;
}

function firmar(texto: string): string {
  return createHmac('sha256', secretoDeFirma()).update(texto).digest('base64url');
}

export function crearToken(datos: DatosSesion, ahora = Date.now()): string {
  const cuerpo = Buffer.from(
    JSON.stringify({ id: datos.idUsuario, rol: datos.rol, vence: ahora + DURACION_SESION_MS }),
  ).toString('base64url');
  return `${cuerpo}.${firmar(cuerpo)}`;
}

// Regresa quien es, o null si el token esta alterado o ya vencio.
export function leerToken(token: string, ahora = Date.now()): DatosSesion | null {
  const partes = token.split('.');
  if (partes.length !== 2 || !partes[0] || !partes[1]) {
    return null;
  }
  const [cuerpo, firma] = partes;
  const esperada = Buffer.from(firmar(cuerpo));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) {
    return null;
  }

  let datos: { id?: unknown; rol?: unknown; vence?: unknown };
  try {
    datos = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8')) as typeof datos;
  } catch {
    return null;
  }
  if (typeof datos.id !== 'number' || typeof datos.vence !== 'number' || datos.vence <= ahora) {
    return null;
  }
  const rol = ROLES.find((r) => r === datos.rol);
  if (!rol) {
    return null;
  }
  return { idUsuario: datos.id, rol };
}
