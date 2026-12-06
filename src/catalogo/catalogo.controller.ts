import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { SoloDuenaGuard } from '../comun/guards/solo-duena.guard';
import { CatalogoService } from './catalogo.service';
import { ImagenesService } from './imagenes.service';
import { FiltrosCatalogoDto } from './dto/filtros-catalogo.dto';
import { GuardarProductoDto } from './dto/guardar-producto.dto';
import type { DatosProducto } from './dominio/entidades';

function aDatos(dto: GuardarProductoDto): DatosProducto {
  return {
    nombre: dto.nombre,
    descripcion: dto.descripcion,
    precio: dto.precio,
    idCategoria: dto.idCategoria,
    variantes: dto.variantes.map((v) => ({
      idVariante: v.idVariante,
      talla: v.talla,
      color: v.color,
      stock: v.stock,
      imagenURL: v.imagenURL ?? null,
    })),
  };
}

// CU Administrar Catalogo de Productos (solo la Duena).
// Pantallas catalogoProductos.html y formularioProducto.html.
@Controller('boutique/productos')
@UseGuards(SoloDuenaGuard)
export class CatalogoController {
  constructor(private readonly catalogo: CatalogoService) {}

  // Paso 2 y flujo 2.2.3.
  @Get()
  listar(@Query() filtros: FiltrosCatalogoDto) {
    return this.catalogo.listar(filtros);
  }

  // Flujo 2.2.1 paso 2: el formulario se llena con los datos actuales.
  @Get(':id')
  detalle(@Param('id', ParseIntPipe) idProducto: number) {
    return this.catalogo.detalle(idProducto);
  }

  // Pasos 10 a 13.
  @Post()
  registrar(@Body() dto: GuardarProductoDto) {
    return this.catalogo.registrar(aDatos(dto));
  }

  // Flujo 2.2.1.
  @Put(':id')
  modificar(@Param('id', ParseIntPipe) idProducto: number, @Body() dto: GuardarProductoDto) {
    return this.catalogo.modificar(idProducto, aDatos(dto));
  }

  // Flujos 2.2.2 y 2.2.7.
  @Delete(':id')
  @HttpCode(204)
  async eliminar(@Param('id', ParseIntPipe) idProducto: number) {
    await this.catalogo.eliminar(idProducto);
  }
}

@Controller('boutique/categorias')
@UseGuards(SoloDuenaGuard)
export class CategoriasController {
  constructor(private readonly catalogo: CatalogoService) {}

  @Get()
  listar() {
    return this.catalogo.categorias();
  }
}

// Paso 8 y flujo 2.2.6. La pagina manda un FormData con el archivo en "imagen".
@Controller('boutique/imagenes')
@UseGuards(SoloDuenaGuard)
export class ImagenesController {
  constructor(private readonly imagenes: ImagenesService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('imagen', {
      storage: memoryStorage(),
      // Tope para no llenar la memoria; el limite de 5 MB con su mensaje lo pone ImagenesService.
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  subir(@UploadedFile() archivo: Express.Multer.File | undefined) {
    return this.imagenes.subir(archivo);
  }
}
