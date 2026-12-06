import { Module } from '@nestjs/common';
import { UsuarioPrismaRepository } from './infra/usuario-prisma.repository';
import { USUARIO_REPOSITORY } from './usuarios.tokens';

// Busca a las personas que usan la tienda y el panel: su rol (para los guards)
// y sus datos para Iniciar Sesion (SesionModule).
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
