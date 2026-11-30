import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';
import { ReportePrismaRepository } from './infra/reporte-prisma.repository';
import { REPORTE_REPOSITORY } from './reportes.tokens';
import { UsuariosModule } from '../usuarios/usuarios.module';

@Module({
  imports: [UsuariosModule],
  controllers: [ReportesController],
  providers: [
    ReportesService,
    {
      provide: REPORTE_REPOSITORY,
      useClass: ReportePrismaRepository,
    },
  ],
  exports: [ReportesService],
})
export class ReportesModule {}
