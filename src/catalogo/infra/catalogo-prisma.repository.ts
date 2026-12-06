import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CatalogoRepository } from '../dominio/catalogo.repository';
import {
  Categoria,
  DatosProducto,
  FiltrosCatalogo,
  ProductoDelCatalogo,
} from '../dominio/entidades';

const CON_VARIANTES = {
  categoria: true,
  variantes: { orderBy: { idVariante: 'asc' } },
} satisfies Prisma.ProductoInclude;

type ProductoConVariantes = Prisma.ProductoGetPayload<{ include: typeof CON_VARIANTES }>;

// Todo lo que impide borrar una variante sin perder historial.
const MOVIMIENTOS_VARIANTE = {
  detallesPedido: true,
  detallesCompra: true,
  devolucionesCambio: true,
  reservas: true,
  salidas: true,
} satisfies Prisma.VarianteProductoCountOutputTypeSelect;

function aProducto(p: ProductoConVariantes): ProductoDelCatalogo {
  return {
    idProducto: p.idProducto,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: Number(p.precio),
    idCategoria: p.idCategoria,
    categoria: p.categoria.nombre,
    variantes: p.variantes.map((v) => ({
      idVariante: v.idVariante,
      talla: v.talla,
      color: v.color,
      imagenURL: v.imagenURL,
      stock: v.stock,
    })),
  };
}

function sumar(conteo: Record<string, number>): number {
  return Object.values(conteo).reduce((suma, n) => suma + n, 0);
}

@Injectable()
export class CatalogoPrismaRepository implements CatalogoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(filtros: FiltrosCatalogo): Promise<ProductoDelCatalogo[]> {
    const productos = await this.prisma.producto.findMany({
      where: {
        // MySQL compara sin importar mayusculas.
        nombre: filtros.nombre ? { contains: filtros.nombre } : undefined,
        idCategoria: filtros.idCategoria,
      },
      include: CON_VARIANTES,
      orderBy: { nombre: 'asc' },
    });
    return productos.map(aProducto);
  }

  async buscar(idProducto: number): Promise<ProductoDelCatalogo | null> {
    const producto = await this.prisma.producto.findUnique({
      where: { idProducto },
      include: CON_VARIANTES,
    });
    return producto ? aProducto(producto) : null;
  }

  categorias(): Promise<Categoria[]> {
    return this.prisma.categoria.findMany({
      select: { idCategoria: true, nombre: true },
      orderBy: { idCategoria: 'asc' },
    });
  }

  async existeCategoria(idCategoria: number): Promise<boolean> {
    const total = await this.prisma.categoria.count({ where: { idCategoria } });
    return total > 0;
  }

  async registrar(datos: DatosProducto): Promise<number> {
    // El create anidado guarda producto y variantes en una sola transaccion.
    const producto = await this.prisma.producto.create({
      data: {
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        precio: datos.precio,
        idCategoria: datos.idCategoria,
        variantes: {
          create: datos.variantes.map((v) => ({
            talla: v.talla,
            color: v.color,
            stock: v.stock,
            imagenURL: v.imagenURL,
          })),
        },
      },
    });
    return producto.idProducto;
  }

  async modificar(idProducto: number, datos: DatosProducto, idsQuitar: number[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.producto.update({
        where: { idProducto },
        data: {
          nombre: datos.nombre,
          descripcion: datos.descripcion,
          precio: datos.precio,
          idCategoria: datos.idCategoria,
        },
      });
      // Primero se quitan, para que una talla y color quitada se pueda volver a crear.
      if (idsQuitar.length > 0) {
        await tx.varianteProducto.deleteMany({
          where: { idProducto, idVariante: { in: idsQuitar } },
        });
      }
      for (const v of datos.variantes) {
        if (v.idVariante !== undefined) {
          await tx.varianteProducto.update({
            where: { idVariante: v.idVariante },
            data: { talla: v.talla, color: v.color, stock: v.stock, imagenURL: v.imagenURL },
          });
        }
      }
      const nuevas = datos.variantes.filter((v) => v.idVariante === undefined);
      if (nuevas.length > 0) {
        await tx.varianteProducto.createMany({
          data: nuevas.map((v) => ({
            idProducto,
            talla: v.talla,
            color: v.color,
            stock: v.stock,
            imagenURL: v.imagenURL,
          })),
        });
      }
    });
  }

  async variantesConMovimientos(idsVariante: number[]): Promise<number[]> {
    const variantes = await this.prisma.varianteProducto.findMany({
      where: { idVariante: { in: idsVariante } },
      select: { idVariante: true, _count: { select: MOVIMIENTOS_VARIANTE } },
    });
    return variantes.filter((v) => sumar(v._count) > 0).map((v) => v.idVariante);
  }

  async contarMovimientos(idProducto: number): Promise<number> {
    const producto = await this.prisma.producto.findUnique({
      where: { idProducto },
      select: {
        _count: { select: { resenas: true } },
        variantes: { select: { _count: { select: MOVIMIENTOS_VARIANTE } } },
      },
    });
    if (!producto) {
      return 0;
    }
    return producto._count.resenas + producto.variantes.reduce((suma, v) => suma + sumar(v._count), 0);
  }

  async eliminar(idProducto: number): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.varianteProducto.deleteMany({ where: { idProducto } }),
      this.prisma.producto.delete({ where: { idProducto } }),
    ]);
  }
}
