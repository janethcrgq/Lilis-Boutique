import { createParamDecorator, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { exigirSesion } from '../../sesion/sesion-de-la-peticion';

// El id de la clienta que inicio sesion (sale de su token).
// Sin sesion responde 401; si entro alguien del personal, 403.
export const ClienteActual = createParamDecorator((_dato: unknown, contexto: ExecutionContext): number => {
  const sesion = exigirSesion(contexto.switchToHttp().getRequest());
  if (sesion.rol !== 'CLIENTE') {
    throw new ForbiddenException('Esta parte de la tienda es solo para clientas.');
  }
  return sesion.idUsuario;
});
