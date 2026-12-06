import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AlmacenamientoImagenes } from './dominio/almacenamiento-imagenes';
import type { CatalogoRepository } from './dominio/catalogo.repository';
import {
  TALLAS,
  type Categoria,
  type DatosProducto,
  type DatosVariante,
  type FiltrosCatalogo,
  type ProductoDelCatalogo,
  type Talla,
} from './dominio/entidades';
import {
  CategoriaInvalidaError,
  DescripcionInvalidaError,
  NombreInvalidoError,
  PrecioInvalidoError,
  ProductoConMovimientosError,
  ProductoNoEncontradoError,
  ProductoSinVariantesError,
  VarianteConMovimientosError,
  VarianteDuplicadaError,
  VarianteInvalidaError,
} from './dominio/errores';
import { ALMACENAMIENTO_IMAGENES, CATALOGO_REPOSITORY } from './catalogo.tokens';

const PRECIO_MAXIMO = 99999.99;
export const CARPETA_IMAGENES = '/uploads/productos/';

// 'T25_5' -> '25.5', 'UNITALLA' -> 'Unitalla', 'M' -> 'M'
export function textoTalla(talla: string): string {
  if (talla === 'UNITALLA') {
    return 'Unitalla';
  }
  return talla.replace('T', '').replace('_', '.');
}

// La misma talla y el mismo color, sin importar mayusculas ni espacios.
function clave(talla: string, color: string): string {
  return `${talla}|${color.trim().toLowerCase()}`;
}

@Injectable()
export class CatalogoService {
  private readonly logger = new Logger('Catalogo');

  constructor(
    @Inject(CATALOGO_REPOSITORY)
    private readonly repo: CatalogoRepository,
    @Inject(ALMACENAMIENTO_IMAGENES)
    private readonly imagenes: AlmacenamientoImagenes,
  ) {}

  // Paso 2 y flujo 2.2.3.
  listar(filtros: FiltrosCatalogo): Promise<ProductoDelCatalogo[]> {
    const nombre = filtros.nombre?.trim();
    return this.repo.listar({
      nombre: nombre ? nombre : undefined,
      idCategoria: filtros.idCategoria,
    });
  }

  categorias(): Promise<Categoria[]> {
    return this.repo.categorias();
  }

  async detalle(idProducto: number): Promise<ProductoDelCatalogo> {
    const producto = await this.repo.buscar(idProducto);
    if (!producto) {
      throw new ProductoNoEncontradoError(idProducto);
    }
    return producto;
  }

  // Pasos 10 a 13 del flujo basico.
  async registrar(datos: DatosProducto): Promise<ProductoDelCatalogo> {
    const limpios = await this.validar(datos);
    // Al registrar todas las variantes son nuevas.
    limpios.variantes.forEach((v) => delete v.idVariante);
    const idProducto = await this.repo.registrar(limpios);
    return this.detalle(idProducto);
  }

  // Flujo 2.2.1. Las variantes que ya no vienen se quitan.
  async modificar(idProducto: number, datos: DatosProducto): Promise<ProductoDelCatalogo> {
    const actual = await this.detalle(idProducto);
    const limpios = await this.validar(datos);

    const idsActuales = new Set(actual.variantes.map((v) => v.idVariante));
    for (const v of limpios.variantes) {
      if (v.idVariante !== undefined && !idsActuales.has(v.idVariante)) {
        throw new VarianteInvalidaError(`La variante ${v.idVariante} no es de este producto`);
      }
    }

    const enviadas = new Set(limpios.variantes.map((v) => v.idVariante));
    const quitar = actual.variantes.filter((v) => !enviadas.has(v.idVariante));
    if (quitar.length > 0) {
      // REGLA (2.2.7): lo que ya se vendio o se compro no se borra.
      const conMovimientos = await this.repo.variantesConMovimientos(quitar.map((v) => v.idVariante));
      const primera = quitar.find((v) => conMovimientos.includes(v.idVariante));
      if (primera) {
        throw new VarianteConMovimientosError(textoTalla(primera.talla), primera.color);
      }
    }

    await this.repo.modificar(idProducto, limpios, quitar.map((v) => v.idVariante));

    const usadas = new Set(limpios.variantes.map((v) => v.imagenURL));
    await this.borrarImagenes(actual.variantes.map((v) => v.imagenURL).filter((url) => !usadas.has(url)));
    return this.detalle(idProducto);
  }

  // Flujo 2.2.2 y 2.2.7.
  async eliminar(idProducto: number): Promise<void> {
    const actual = await this.detalle(idProducto);
    const movimientos = await this.repo.contarMovimientos(idProducto);
    if (movimientos > 0) {
      throw new ProductoConMovimientosError(actual.nombre);
    }
    await this.repo.eliminar(idProducto);
    await this.borrarImagenes(actual.variantes.map((v) => v.imagenURL));
  }

  // REGLA (paso 11 y flujos 2.2.4 y 2.2.5). El navegador ya revisa lo mismo,
  // pero aqui se vuelve a revisar sin fiarse de lo que mando.
  private async validar(datos: DatosProducto): Promise<DatosProducto> {
    const nombre = (datos.nombre ?? '').trim();
    if (!nombre) {
      throw new NombreInvalidoError('Escribe el nombre del producto');
    }
    if (nombre.length > 100) {
      throw new NombreInvalidoError('El nombre puede tener máximo 100 caracteres');
    }

    const descripcion = (datos.descripcion ?? '').trim();
    if (!descripcion) {
      throw new DescripcionInvalidaError('Escribe la descripción del producto');
    }
    if (descripcion.length > 2000) {
      throw new DescripcionInvalidaError('La descripción puede tener máximo 2000 caracteres');
    }

    const precio = Number(datos.precio);
    if (!Number.isFinite(precio) || precio <= 0) {
      throw new PrecioInvalidoError('El precio debe ser mayor a 0');
    }
    if (precio > PRECIO_MAXIMO) {
      throw new PrecioInvalidoError('El precio no puede ser mayor a $99,999.99');
    }
    if (Math.abs(precio * 100 - Math.round(precio * 100)) > 1e-6) {
      throw new PrecioInvalidoError('El precio puede tener máximo 2 decimales');
    }

    if (!Number.isInteger(datos.idCategoria) || !(await this.repo.existeCategoria(datos.idCategoria))) {
      throw new CategoriaInvalidaError();
    }

    const variantes = datos.variantes ?? [];
    if (variantes.length === 0) {
      throw new ProductoSinVariantesError();
    }

    const vistas = new Set<string>();
    const limpias: DatosVariante[] = variantes.map((v) => {
      const limpia = this.validarVariante(v);
      const k = clave(limpia.talla, limpia.color);
      if (vistas.has(k)) {
        throw new VarianteDuplicadaError(textoTalla(limpia.talla), limpia.color);
      }
      vistas.add(k);
      return limpia;
    });

    return {
      nombre,
      descripcion,
      precio: Math.round(precio * 100) / 100,
      idCategoria: datos.idCategoria,
      variantes: limpias,
    };
  }

  private validarVariante(v: DatosVariante): DatosVariante {
    if (!TALLAS.includes(v.talla)) {
      throw new VarianteInvalidaError('Elige una talla de la lista');
    }
    const color = (v.color ?? '').trim();
    if (!color) {
      throw new VarianteInvalidaError(`Escribe el color de la variante talla ${textoTalla(v.talla)}`);
    }
    if (color.length > 40) {
      throw new VarianteInvalidaError('El color puede tener máximo 40 caracteres');
    }
    if (!Number.isInteger(v.stock) || v.stock < 0) {
      throw new VarianteInvalidaError(`La existencia de ${textoTalla(v.talla)} · ${color} debe ser un número entero de 0 en adelante`);
    }
    if (v.stock > 9999) {
      throw new VarianteInvalidaError('La existencia puede ser máximo 9999 piezas');
    }
    const imagenURL = v.imagenURL ? v.imagenURL : null;
    // Solo se aceptan imagenes que subio ImagenesService.
    if (imagenURL !== null && (!imagenURL.startsWith(CARPETA_IMAGENES) || imagenURL.includes('..'))) {
      throw new VarianteInvalidaError('La imagen de la variante no es válida, vuelve a subirla');
    }
    return {
      idVariante: v.idVariante,
      talla: v.talla as Talla,
      color,
      stock: v.stock,
      imagenURL,
    };
  }

  // Si una imagen no se pudo borrar no se detiene nada: el producto ya quedo bien.
  private async borrarImagenes(urls: (string | null)[]): Promise<void> {
    for (const url of urls) {
      if (!url) {
        continue;
      }
      try {
        await this.imagenes.eliminar(url);
      } catch (error) {
        this.logger.warn(`No se pudo borrar la imagen ${url}: ${String(error)}`);
      }
    }
  }
}
