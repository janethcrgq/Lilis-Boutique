import { CatalogoService } from './catalogo.service';
import type { AlmacenamientoImagenes } from './dominio/almacenamiento-imagenes';
import type { CatalogoRepository } from './dominio/catalogo.repository';
import type { DatosProducto, ProductoDelCatalogo } from './dominio/entidades';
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

function datos(cambios: Partial<DatosProducto> = {}): DatosProducto {
  return {
    nombre: '  Vestido midi floral ',
    descripcion: 'Vestido de tirantes con estampado floral',
    precio: 649,
    idCategoria: 1,
    variantes: [
      { talla: 'M', color: 'Negro', stock: 2, imagenURL: '/uploads/productos/negro-m.jpg' },
      { talla: 'S', color: 'Negro', stock: 1, imagenURL: null },
    ],
    ...cambios,
  };
}

const GUARDADO: ProductoDelCatalogo = {
  idProducto: 7,
  nombre: 'Vestido midi floral',
  descripcion: 'Vestido de tirantes con estampado floral',
  precio: 649,
  idCategoria: 1,
  categoria: 'Vestidos',
  variantes: [
    { idVariante: 10, talla: 'M', color: 'Negro', stock: 2, imagenURL: '/uploads/productos/negro-m.jpg' },
    { idVariante: 11, talla: 'M', color: 'Rojo', stock: 0, imagenURL: '/uploads/productos/rojo-m.jpg' },
  ],
};

describe('CatalogoService', () => {
  let repo: jest.Mocked<CatalogoRepository>;
  let imagenes: jest.Mocked<AlmacenamientoImagenes>;
  let servicio: CatalogoService;

  beforeEach(() => {
    repo = {
      listar: jest.fn().mockResolvedValue([]),
      buscar: jest.fn().mockResolvedValue(structuredClone(GUARDADO)),
      categorias: jest.fn().mockResolvedValue([]),
      existeCategoria: jest.fn().mockResolvedValue(true),
      registrar: jest.fn().mockResolvedValue(7),
      modificar: jest.fn(),
      variantesConMovimientos: jest.fn().mockResolvedValue([]),
      contarMovimientos: jest.fn().mockResolvedValue(0),
      eliminar: jest.fn(),
    };
    imagenes = { guardar: jest.fn(), eliminar: jest.fn() };
    servicio = new CatalogoService(repo, imagenes);
  });

  describe('flujo basico: registrar producto', () => {
    it('guarda el producto con los textos limpios y sus variantes nuevas', async () => {
      await servicio.registrar(datos({ variantes: [{ idVariante: 99, talla: 'M', color: ' Negro ', stock: 2, imagenURL: null }] }));
      expect(repo.registrar.mock.calls).toContainEqual([{
        nombre: 'Vestido midi floral',
        descripcion: 'Vestido de tirantes con estampado floral',
        precio: 649,
        idCategoria: 1,
        variantes: [{ talla: 'M', color: 'Negro', stock: 2, imagenURL: null }],
      }]);
    });

    it('acepta existencia en 0', async () => {
      await servicio.registrar(datos({ variantes: [{ talla: 'UNITALLA', color: 'Negro', stock: 0, imagenURL: null }] }));
      expect(repo.registrar.mock.calls).not.toHaveLength(0);
    });
  });

  describe('2.2.4 A: datos incompletos o invalidos', () => {
    it.each([
      ['nombre vacio', { nombre: '   ' }, NombreInvalidoError],
      ['descripcion vacia', { descripcion: '' }, DescripcionInvalidaError],
      ['precio en 0', { precio: 0 }, PrecioInvalidoError],
      ['precio negativo', { precio: -10 }, PrecioInvalidoError],
      ['precio con 3 decimales', { precio: 10.555 }, PrecioInvalidoError],
    ])('rechaza %s sin guardar', async (_caso, cambios, error) => {
      await expect(servicio.registrar(datos(cambios as Partial<DatosProducto>))).rejects.toBeInstanceOf(error);
      expect(repo.registrar.mock.calls).toHaveLength(0);
    });

    it('rechaza una categoria que no existe', async () => {
      repo.existeCategoria.mockResolvedValue(false);
      await expect(servicio.registrar(datos({ idCategoria: 999 }))).rejects.toBeInstanceOf(CategoriaInvalidaError);
    });

    it('rechaza existencia negativa o con decimales', async () => {
      await expect(servicio.registrar(datos({ variantes: [{ talla: 'M', color: 'Negro', stock: -1, imagenURL: null }] }))).rejects.toBeInstanceOf(VarianteInvalidaError);
      await expect(servicio.registrar(datos({ variantes: [{ talla: 'M', color: 'Negro', stock: 1.5, imagenURL: null }] }))).rejects.toBeInstanceOf(VarianteInvalidaError);
    });

    it('rechaza una imagen que no subio el sistema', async () => {
      await expect(servicio.registrar(datos({ variantes: [{ talla: 'M', color: 'Negro', stock: 1, imagenURL: 'https://otro.sitio/foto.jpg' }] }))).rejects.toBeInstanceOf(VarianteInvalidaError);
      await expect(servicio.registrar(datos({ variantes: [{ talla: 'M', color: 'Negro', stock: 1, imagenURL: '/uploads/productos/../comprobantes/x.pdf' }] }))).rejects.toBeInstanceOf(VarianteInvalidaError);
    });
  });

  it('2.2.4 B: rechaza un producto sin variantes', async () => {
    await expect(servicio.registrar(datos({ variantes: [] }))).rejects.toBeInstanceOf(ProductoSinVariantesError);
    expect(repo.registrar.mock.calls).toHaveLength(0);
  });

  it('2.2.5: rechaza la misma talla y color aunque cambien mayusculas o espacios', async () => {
    const repetidas = [
      { talla: 'M' as const, color: 'Negro', stock: 1, imagenURL: null },
      { talla: 'M' as const, color: ' negro ', stock: 3, imagenURL: null },
    ];
    await expect(servicio.registrar(datos({ variantes: repetidas }))).rejects.toBeInstanceOf(VarianteDuplicadaError);
    expect(repo.registrar.mock.calls).toHaveLength(0);
  });

  describe('2.2.1: modificar producto', () => {
    it('actualiza, quita la variante que ya no viene y borra su imagen', async () => {
      await servicio.modificar(7, datos({ variantes: [{ idVariante: 10, talla: 'M', color: 'Negro', stock: 5, imagenURL: '/uploads/productos/negro-m.jpg' }] }));
      expect(repo.modificar.mock.calls).toContainEqual([7, expect.objectContaining({ variantes: [expect.objectContaining({ idVariante: 10, stock: 5 })] }), [11]]);
      expect(imagenes.eliminar.mock.calls).toContainEqual(['/uploads/productos/rojo-m.jpg']);
      expect(imagenes.eliminar.mock.calls).not.toContainEqual(['/uploads/productos/negro-m.jpg']);
    });

    it('no quita una variante que ya tiene pedidos (2.2.7)', async () => {
      repo.variantesConMovimientos.mockResolvedValue([11]);
      await expect(servicio.modificar(7, datos({ variantes: [{ idVariante: 10, talla: 'M', color: 'Negro', stock: 2, imagenURL: null }] }))).rejects.toBeInstanceOf(VarianteConMovimientosError);
      expect(repo.modificar.mock.calls).toHaveLength(0);
    });

    it('rechaza una variante de otro producto', async () => {
      await expect(servicio.modificar(7, datos({ variantes: [{ idVariante: 500, talla: 'M', color: 'Negro', stock: 2, imagenURL: null }] }))).rejects.toBeInstanceOf(VarianteInvalidaError);
    });

    it('avisa si el producto no existe', async () => {
      repo.buscar.mockResolvedValue(null);
      await expect(servicio.modificar(99, datos())).rejects.toBeInstanceOf(ProductoNoEncontradoError);
    });
  });

  describe('2.2.2 y 2.2.7: eliminar producto', () => {
    it('elimina el producto sin movimientos y borra sus imagenes', async () => {
      await servicio.eliminar(7);
      expect(repo.eliminar.mock.calls).toContainEqual([7]);
      expect(imagenes.eliminar.mock.calls).toHaveLength(2);
    });

    it('no elimina un producto con pedidos, compras o devoluciones', async () => {
      repo.contarMovimientos.mockResolvedValue(12);
      await expect(servicio.eliminar(7)).rejects.toBeInstanceOf(ProductoConMovimientosError);
      expect(repo.eliminar.mock.calls).toHaveLength(0);
      expect(imagenes.eliminar.mock.calls).toHaveLength(0);
    });

    it('si una imagen no se puede borrar el producto queda eliminado igual', async () => {
      imagenes.eliminar.mockRejectedValue(new Error('disco'));
      await expect(servicio.eliminar(7)).resolves.toBeUndefined();
      expect(repo.eliminar.mock.calls).toContainEqual([7]);
    });
  });

  it('2.2.3: busca sin espacios de mas y sin filtro si el texto queda vacio', async () => {
    await servicio.listar({ nombre: '  vestido ', idCategoria: 1 });
    expect(repo.listar.mock.calls).toContainEqual([{ nombre: 'vestido', idCategoria: 1 }]);
    await servicio.listar({ nombre: '   ' });
    expect(repo.listar.mock.calls.at(-1)).toEqual([{ nombre: undefined, idCategoria: undefined }]);
  });
});
