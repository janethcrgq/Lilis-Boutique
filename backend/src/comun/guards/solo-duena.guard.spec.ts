import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { UsuarioRepository } from '../../usuarios/dominio/usuario.repository';
import { crearToken } from '../../sesion/tokens';
import { RolNoDisponibleError, SoloDuenaGuard } from './solo-duena.guard';

function peticionDe(idUsuario: number): ExecutionContext {
  const token = crearToken({ idUsuario, rol: 'DUENA' });
  const req = { headers: { authorization: `Bearer ${token}` } };
  return { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext;
}

function guardCon(buscarRol: jest.Mock) {
  return new SoloDuenaGuard({ buscarRol } as unknown as UsuarioRepository);
}

describe('SoloDuenaGuard', () => {
  it('deja pasar a la Dueña', async () => {
    await expect(guardCon(jest.fn().mockResolvedValue('DUENA')).canActivate(peticionDe(1))).resolves.toBe(true);
  });

  it('no deja pasar a la Vendedora (2.2.5)', async () => {
    await expect(guardCon(jest.fn().mockResolvedValue('VENDEDORA')).canActivate(peticionDe(2))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('avisa que el servicio no esta disponible si la base de datos no responde (BUG-01)', async () => {
    const guard = guardCon(jest.fn().mockRejectedValue(new Error('Can\'t reach database server')));
    await expect(guard.canActivate(peticionDe(1))).rejects.toThrow(RolNoDisponibleError);
  });
});
