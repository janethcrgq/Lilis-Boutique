import { Module } from '@nestjs/common';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { CatalogoController, CategoriasController, ImagenesController } from './catalogo.controller';
import { CatalogoService } from './catalogo.service';
import { ImagenesService } from './imagenes.service';
import { CatalogoPrismaRepository } from './infra/catalogo-prisma.repository';
import { AlmacenamientoLocal } from './infra/almacenamiento-local';
import { ALMACENAMIENTO_IMAGENES, CATALOGO_REPOSITORY } from './catalogo.tokens';

// CU Administrar Catalogo de Productos. El catalogo que ven las clientas
// sigue en ProductosModule (/productos).
@Module({
  imports: [UsuariosModule],
  controllers: [CatalogoController, CategoriasController, ImagenesController],
  providers: [
    CatalogoService,
    ImagenesService,
    {
      provide: CATALOGO_REPOSITORY,
      useClass: CatalogoPrismaRepository,
    },
    {
      provide: ALMACENAMIENTO_IMAGENES,
      useClass: AlmacenamientoLocal,
    },
  ],
})
export class CatalogoModule {}
