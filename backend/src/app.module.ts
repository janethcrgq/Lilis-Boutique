import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { CarritoModule } from './carrito/carrito.module';
import { PedidosModule } from './pedidos/pedidos.module';
import { PagosModule } from './pagos/pagos.module';
import { EnviosModule } from './envios/envios.module';
import { DireccionesModule } from './direcciones/direcciones.module';
import { ProductosModule } from './productos/productos.module';
import { ReportesModule } from './reportes/reportes.module';
import { CatalogoModule } from './catalogo/catalogo.module';
import { SesionModule } from './sesion/sesion.module';
import { PedidosPanelModule } from './pedidos-panel/pedidos-panel.module';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule, CarritoModule, PedidosModule, PagosModule, EnviosModule, DireccionesModule, ProductosModule, ReportesModule, CatalogoModule, SesionModule, PedidosPanelModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
