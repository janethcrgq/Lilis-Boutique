import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { exigirSesion } from '../../sesion/sesion-de-la-peticion';
import type { DatosSesion } from '../../sesion/tokens';

// Quien tiene la sesion abierta (cualquier rol). Sin sesion responde 401.
export const UsuarioActual = createParamDecorator((_dato: unknown, contexto: ExecutionContext): DatosSesion => {
  return exigirSesion(contexto.switchToHttp().getRequest());
});
