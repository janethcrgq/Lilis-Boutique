import { UnauthorizedException } from '@nestjs/common';
import { DatosSesion, leerToken } from './tokens';

type Peticion = { headers: Record<string, string | string[] | undefined> };

// Quien hizo la peticion, segun el header Authorization: Bearer <token>.
// Sin header regresa null; con un token alterado o vencido responde 401.
export function sesionDeLaPeticion(req: Peticion): DatosSesion | null {
  const encabezado = req.headers['authorization'];
  if (typeof encabezado !== 'string' || !encabezado) {
    return null;
  }
  const [tipo, token] = encabezado.split(' ');
  const datos = tipo === 'Bearer' && token ? leerToken(token) : null;
  if (!datos) {
    throw new UnauthorizedException('Tu sesión terminó. Vuelve a iniciar sesión.');
  }
  return datos;
}

// Igual, pero sin sesion responde 401.
export function exigirSesion(req: Peticion): DatosSesion {
  const datos = sesionDeLaPeticion(req);
  if (!datos) {
    throw new UnauthorizedException('Inicia sesión para continuar.');
  }
  return datos;
}
