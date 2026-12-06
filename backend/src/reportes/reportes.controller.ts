import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ReportesService } from './reportes.service';
import { ReporteIngresosDto } from './dto/reporte-ingresos.dto';
import { SoloDuenaGuard } from '../comun/guards/solo-duena.guard';

// Pantalla reporteIngresos.html (CU Generar Reporte de Ingresos).
@Controller('boutique/reportes')
@UseGuards(SoloDuenaGuard)
export class ReportesController {
  constructor(private readonly reportes: ReportesService) {}

  @Get('ingresos')
  ingresos(@Query() query: ReporteIngresosDto) {
    return this.reportes.ingresosDelPeriodo(
      query.tipo,
      query.fecha,
      query.desde,
      query.hasta,
    );
  }
}
