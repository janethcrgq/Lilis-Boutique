import {
  Categoria,
  DatosProducto,
  FiltrosCatalogo,
  ProductoDelCatalogo,
} from './entidades';

export interface CatalogoRepository {
  listar(filtros: FiltrosCatalogo): Promise<ProductoDelCatalogo[]>;
  buscar(idProducto: number): Promise<ProductoDelCatalogo | null>;
  categorias(): Promise<Categoria[]>;
  existeCategoria(idCategoria: number): Promise<boolean>;

  // Guarda el producto con todas sus variantes en una sola transaccion
  // y regresa su id.
  registrar(datos: DatosProducto): Promise<number>;

  // En una sola transaccion: actualiza el producto, quita las variantes
  // de idsQuitar, actualiza las que traen idVariante y crea las nuevas.
  modificar(idProducto: number, datos: DatosProducto, idsQuitar: number[]): Promise<void>;

  // De esas variantes, las que aparecen en pedidos, compras, devoluciones,
  // reservas o salidas de inventario.
  variantesConMovimientos(idsVariante: number[]): Promise<number[]>;

  // Pedidos, compras, devoluciones, reservas, salidas y reseñas del producto.
  contarMovimientos(idProducto: number): Promise<number>;

  // Quita las variantes y luego el producto, en una sola transaccion.
  eliminar(idProducto: number): Promise<void>;
}
