import {
  ConflictoError,
  DatoInvalidoError,
  NoEncontradoError,
} from '../../comun/errores';

// La pagina usa el nombre de cada error para marcar el campo que falla.

export class ProductoNoEncontradoError extends NoEncontradoError {
  constructor(idProducto: number) {
    super(`No existe el producto ${idProducto}`);
  }
}

// ---------- Flujo 2.2.4 A: datos incompletos o invalidos ----------
export class NombreInvalidoError extends DatoInvalidoError {
  constructor(motivo: string) {
    super(motivo);
  }
}

export class DescripcionInvalidaError extends DatoInvalidoError {
  constructor(motivo: string) {
    super(motivo);
  }
}

export class PrecioInvalidoError extends DatoInvalidoError {
  constructor(motivo: string) {
    super(motivo);
  }
}

export class CategoriaInvalidaError extends DatoInvalidoError {
  constructor() {
    super('Elige una categoría que exista');
  }
}

export class VarianteInvalidaError extends DatoInvalidoError {
  constructor(motivo: string) {
    super(motivo);
  }
}

// ---------- Flujo 2.2.4 B ----------
export class ProductoSinVariantesError extends DatoInvalidoError {
  constructor() {
    super('El producto debe tener al menos una variante');
  }
}

// ---------- Flujo 2.2.5 ----------
export class VarianteDuplicadaError extends DatoInvalidoError {
  constructor(talla: string, color: string) {
    super(`Ya existe la variante ${talla} · ${color}. Cambia la talla o el color, o edita la existencia de la que ya está registrada`);
  }
}

// ---------- Flujo 2.2.6 ----------
export class ImagenNoValidaError extends DatoInvalidoError {
  constructor(motivo: string) {
    super(motivo);
  }
}

// ---------- Flujo 2.2.7: se conserva el historial de ventas ----------
export class ProductoConMovimientosError extends ConflictoError {
  constructor(nombre: string) {
    super(`${nombre} tiene pedidos, compras o devoluciones registrados, así que no se puede eliminar. Si ya no lo quieres vender, deja la existencia de sus variantes en 0`);
  }
}

export class VarianteConMovimientosError extends ConflictoError {
  constructor(talla: string, color: string) {
    super(`La variante ${talla} · ${color} tiene pedidos, compras o devoluciones registrados, así que no se puede quitar. Deja su existencia en 0`);
  }
}
