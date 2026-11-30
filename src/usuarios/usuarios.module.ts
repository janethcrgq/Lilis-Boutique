import { Module } from '@nestjs/common';
import { UsuarioPrismaRepository } from './infra/usuario-prisma.repository';
import { USUARIO_REPOSITORY } from './usuarios.tokens';

// Por ahora solo sirve para saber el rol de quien usa el panel.
// En C2 (Iniciar Sesion) aqui va lo demas de usuarios.
@Module({
  providers: [
    {
      provide: USUARIO_REPOSITORY,
      useClass: UsuarioPrismaRepository,
    },
  ],
  exports: [USUARIO_REPOSITORY],
})
export class UsuariosModule {}
