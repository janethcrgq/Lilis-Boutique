import { Module } from '@nestjs/common';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { PagosService } from './pagos.service';
import { PagoPrismaRepository } from './infra/pago-prisma.repository';
import { PasarelaSimulada } from './infra/pasarela-simulada';
import { PAGO_REPOSITORY, PASARELA_PAGOS } from './pagos.tokens';
import { PagosController } from './pagos.controller';
import { BoutiqueController } from './boutique.controller';

@Module({
  imports: [NotificacionesModule, UsuariosModule],
  controllers: [PagosController, BoutiqueController],
  providers: [
    PagosService,
    {
      provide: PAGO_REPOSITORY,
      useClass: PagoPrismaRepository,
    },
    {
      provide: PASARELA_PAGOS,
      useClass: PasarelaSimulada,
    },
  ],
  // PAGO_REPOSITORY tambien lo usa el panel de pedidos (Administrar Pedidos).
  exports: [PagosService, PAGO_REPOSITORY],
})
export class PagosModule {}
