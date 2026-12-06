import { Module } from '@nestjs/common';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { SesionController } from './sesion.controller';
import { SesionService } from './sesion.service';

// C2 Iniciar Sesion. Cerrar sesion lo hace la pagina: borra su token.
@Module({
  imports: [UsuariosModule],
  controllers: [SesionController],
  providers: [SesionService],
})
export class SesionModule {}
