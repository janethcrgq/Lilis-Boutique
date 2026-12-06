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

// REGLA (requerimiento 3.1 y 2.2.5): solo la Duena entra.
// Lo usan el Reporte de Ingresos y Administrar Catalogo.
// Quien entra sale del token de su sesion; el rol se vuelve a leer de la
// base de datos por si cambio despues de iniciar sesion.
@Injectable()
export class SoloDuenaGuard implements CanActivate {
  constructor(
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarios: UsuarioRepository,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const sesion = exigirSesion(contexto.switchToHttp().getRequest());
    const rol = await this.usuarios.buscarRol(sesion.idUsuario);
    if (rol !== 'DUENA') {
      throw new ForbiddenException(
        'Solo la Dueña puede usar esta parte del panel',
      );
    }
    return true;
  }
}
