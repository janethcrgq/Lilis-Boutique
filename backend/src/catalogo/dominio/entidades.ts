// CU Administrar Catalogo de Productos (solo la Duena).

// Las mismas tallas del enum Tallas de schema.prisma.
export const TALLAS = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'T22',
  'T22_5',
  'T23',
  'T23_5',
  'T24',
  'T24_5',
  'T25',
  'T25_5',
  'T26',
  'T26_5',
  'T27',
  'UNITALLA',
] as const;

export type Talla = (typeof TALLAS)[number];

// Una variante es una talla y un color del producto, con su existencia.
export interface VarianteDelCatalogo {
  idVariante: number;
  talla: Talla;
  color: string;
  imagenURL: string | null;
  stock: number;
}

export interface ProductoDelCatalogo {
  idProducto: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  idCategoria: number;
  categoria: string;
  variantes: VarianteDelCatalogo[];
}

export interface Categoria {
  idCategoria: number;
  nombre: string;
}

// Flujo 2.2.3: buscar por nombre o filtrar por categoria.
export interface FiltrosCatalogo {
  nombre?: string;
  idCategoria?: number;
}

// Lo que captura la Duena en el formulario (pasos 4 a 9 y flujo 2.2.1).
// Una variante con idVariante ya existe; sin idVariante es nueva.
export interface DatosVariante {
  idVariante?: number;
  talla: Talla;
  color: string;
  stock: number;
  imagenURL: string | null;
}

export interface DatosProducto {
  nombre: string;
  descripcion: string;
  precio: number;
  idCategoria: number;
  variantes: DatosVariante[];
}
