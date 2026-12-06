import { Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { SoloPersonalGuard } from '../comun/guards/solo-personal.guard';
import { PagosService } from './pagos.service';


// Panel de pagos: solo con sesion de la Duena o la Vendedora.
@UseGuards(SoloPersonalGuard)
@Controller('boutique')
export class BoutiqueController {
  constructor(private readonly pagos: PagosService) {}

  @Get('transferencias')
  transferencias() {
    return this.pagos.listarTransferenciasPendientes();
  }

  @Post('transferencias/:idPago/aprobar')
  aprobar(@Param('idPago', ParseIntPipe) idPago: number) {
    return this.pagos.aprobarTransferencia(idPago);
  }

  @Get('folios/:folio')
  buscarFolio(@Param('folio') folio: string) {
    return this.pagos.buscarPorFolio(folio);
  }

  @Post('folios/:folio/cobrar')
  cobrar(@Param('folio') folio: string) {
    return this.pagos.cobrarEnBoutique(folio);
  }
}