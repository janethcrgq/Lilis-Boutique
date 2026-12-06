import { Module } from '@nestjs/common';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { PagosModule } from '../pagos/pagos.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { PedidoPanelPrismaRepository } from './infra/pedido-panel-prisma.repository';
import { PedidosPanelController } from './pedidos-panel.controller';
import { PedidosPanelService } from './pedidos-panel.service';
import { PEDIDO_PANEL_REPOSITORY } from './pedidos-panel.tokens';

// CU Administrar Pedidos: el panel de pedidos de la Duena y la Vendedora.
@Module({
  imports: [PagosModule, NotificacionesModule, UsuariosModule],
  controllers: [PedidosPanelController],
  providers: [
    PedidosPanelService,
    {
      provide: PEDIDO_PANEL_REPOSITORY,
      useClass: PedidoPanelPrismaRepository,
    },
  ],
})
export class PedidosPanelModule {}
