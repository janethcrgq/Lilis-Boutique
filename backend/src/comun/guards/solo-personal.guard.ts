import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { UsuarioRepository } from '../../usuarios/dominio/usuario.repository';
import { USUARIO_REPOSITORY } from '../../usuarios/usuarios.tokens';
import { exigirSesion } from '../../sesion/sesion-de-la-peticion';

// El panel de pagos (transferencias y cobro con folio): la Duena o la Vendedora.
@Injectable()
export class SoloPersonalGuard implements CanActivate {
  constructor(
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarios: UsuarioRepository,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const sesion = exigirSesion(contexto.switchToHttp().getRequest());
    const rol = await this.usuarios.buscarRol(sesion.idUsuario);
    if (rol !== 'DUENA' && rol !== 'VENDEDORA') {
      throw new ForbiddenException('Solo el personal de la boutique puede usar el panel');
    }
    return true;
  }
}
