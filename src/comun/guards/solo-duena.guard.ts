import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { UsuarioRepository } from '../../usuarios/dominio/usuario.repository';
import { USUARIO_REPOSITORY } from '../../usuarios/usuarios.tokens';

// REGLA (requerimiento 3.1 y 2.2.5): solo la Duena entra.
// Lo usan el Reporte de Ingresos y Administrar Catalogo.
// Mientras no existe Iniciar Sesion (C2), el panel manda el id de quien lo
// usa en el header x-id-cliente. Cuando haya sesion, solo cambia esto.
@Injectable()
export class SoloDuenaGuard implements CanActivate {
  constructor(
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarios: UsuarioRepository,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const req = contexto
      .switchToHttp()
      .getRequest<{ headers: Record<string, string | undefined> }>();
    const idUsuario = Number(req.headers['x-id-cliente']);

    let rol = null;
    if (Number.isInteger(idUsuario) && idUsuario > 0) {
      rol = await this.usuarios.buscarRol(idUsuario);
    }
    if (rol !== 'DUENA') {
      throw new ForbiddenException(
        'Solo la Dueña puede usar esta parte del panel',
      );
    }
    return true;
  }
}
