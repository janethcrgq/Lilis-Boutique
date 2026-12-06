import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SoloPersonalGuard } from '../comun/guards/solo-personal.guard';
import { FiltroPedidosDto } from './dto/filtro-pedidos.dto';
import { MotivoDto } from './dto/motivo.dto';
import { PedidosPanelService } from './pedidos-panel.service';

// CU Administrar Pedidos (pantalla /panel/pedidos).
// 2.2.10 y requerimiento 3.1: solo la Duena o la Vendedora; el rol se
// revisa aqui en el servidor (sin sesion 401, con otro rol 403).
@UseGuards(SoloPersonalGuard)
@Controller('boutique/pedidos')
export class PedidosPanelController {
  constructor(private readonly pedidos: PedidosPanelService) {}

  // GET /boutique/pedidos?estado=por-atender&buscar=...&pagina=1
  @Get()
  listar(@Query() query: FiltroPedidosDto) {
    return this.pedidos.listar(query);
  }

  // 2.2.4: va antes de :id para que "folios" no se lea como id.
  @Get('folios/:folio')
  buscarPorFolio(@Param('folio') folio: string) {
    return this.pedidos.buscarPorFolio(folio);
  }

  @Post('folios/:folio/cobrar-entregar')
  @HttpCode(200)
  cobrarYEntregar(@Param('folio') folio: string) {
    return this.pedidos.cobrarYEntregar(folio);
  }

  @Get(':id')
  detalle(@Param('id', ParseIntPipe) idPedido: number) {
    return this.pedidos.detalle(idPedido);
  }

  @Post(':id/pago/aprobar')
  @HttpCode(200)
  aprobarPago(@Param('id', ParseIntPipe) idPedido: number) {
    return this.pedidos.aprobarPago(idPedido);
  }

  @Post(':id/pago/rechazar')
  @HttpCode(200)
  rechazarPago(
    @Param('id', ParseIntPipe) idPedido: number,
    @Body() dto: MotivoDto,
  ) {
    return this.pedidos.rechazarPago(idPedido, dto.motivo);
  }

  @Post(':id/entregar')
  @HttpCode(200)
  entregar(@Param('id', ParseIntPipe) idPedido: number) {
    return this.pedidos.entregar(idPedido);
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  cancelar(
    @Param('id', ParseIntPipe) idPedido: number,
    @Body() dto: MotivoDto,
  ) {
    return this.pedidos.cancelar(idPedido, dto.motivo);
  }
}
