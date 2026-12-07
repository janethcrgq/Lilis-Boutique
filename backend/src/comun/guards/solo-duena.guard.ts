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
import { ServicioNoDisponibleError } from '../errores';

// Si la base de datos no responde al leer el rol se avisa con 503,
// igual que cuando falla la consulta del reporte (2.2.6).
export class RolNoDisponibleError extends ServicioNoDisponibleError {
  constructor() {
    super('No se pudo consultar la información, intenta de nuevo');
  }
}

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
    let rol: string | null;
    try {
      rol = await this.usuarios.buscarRol(sesion.idUsuario);
    } catch {
      throw new RolNoDisponibleError();
    }
    if (rol !== 'DUENA') {
      throw new ForbiddenException(
        'Solo la Dueña puede usar esta parte del panel',
      );
    }
    return true;
  }
}
