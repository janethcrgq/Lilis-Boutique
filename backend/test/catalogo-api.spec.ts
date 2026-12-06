import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { CatalogoModule } from '../src/catalogo/catalogo.module';
import { ALMACENAMIENTO_IMAGENES, CATALOGO_REPOSITORY } from '../src/catalogo/catalogo.tokens';
import type { CatalogoRepository } from '../src/catalogo/dominio/catalogo.repository';
import type { DatosProducto, ProductoDelCatalogo } from '../src/catalogo/dominio/entidades';
import { USUARIO_REPOSITORY } from '../src/usuarios/usuarios.tokens';
import { DominioExceptionFilter } from '../src/comun/filtros/dominio.filter';
import { crearToken } from '../src/sesion/tokens';

// Prueba el CU Administrar Catalogo por HTTP (guard, DTO, errores y subida
// de imagenes) con un repositorio en memoria en lugar de MySQL.

const CATEGORIAS = [
  { idCategoria: 1, nombre: 'Vestidos' },
  { idCategoria: 2, nombre: 'Blusas' },
];

class RepositorioEnMemoria implements CatalogoRepository {
  productos: ProductoDelCatalogo[] = [];
  conMovimientos = new Set<number>();
  private siguiente = 1;

  listar(f: { nombre?: string; idCategoria?: number }) {
    return Promise.resolve(this.productos.filter((p) =>
      (!f.nombre || p.nombre.toLowerCase().includes(f.nombre.toLowerCase())) &&
      (!f.idCategoria || p.idCategoria === f.idCategoria)));
  }
  buscar(id: number) {
    return Promise.resolve(this.productos.find((p) => p.idProducto === id) ?? null);
  }
  categorias() {
    return Promise.resolve(CATEGORIAS);
  }
  existeCategoria(id: number) {
    return Promise.resolve(CATEGORIAS.some((c) => c.idCategoria === id));
  }
  registrar(d: DatosProducto) {
    const idProducto = this.siguiente++;
    this.productos.push({
      idProducto,
      nombre: d.nombre,
      descripcion: d.descripcion,
      precio: d.precio,
      idCategoria: d.idCategoria,
      categoria: CATEGORIAS.find((c) => c.idCategoria === d.idCategoria)!.nombre,
      variantes: d.variantes.map((v, i) => ({ idVariante: idProducto * 100 + i, talla: v.talla, color: v.color, stock: v.stock, imagenURL: v.imagenURL })),
    });
    return Promise.resolve(idProducto);
  }
  modificar() {
    return Promise.resolve();
  }
  variantesConMovimientos() {
    return Promise.resolve([]);
  }
  contarMovimientos(id: number) {
    return Promise.resolve(this.conMovimientos.has(id) ? 3 : 0);
  }
  eliminar(id: number) {
    this.productos = this.productos.filter((p) => p.idProducto !== id);
    return Promise.resolve();
  }
}

// El header Authorization con el token de cada una.
const DUENA = `Bearer ${crearToken({ idUsuario: 1, rol: 'DUENA' })}`;
const VENDEDORA = `Bearer ${crearToken({ idUsuario: 2, rol: 'VENDEDORA' })}`;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

const VESTIDO = {
  nombre: 'Vestido midi floral',
  descripcion: 'Vestido de tirantes con estampado floral',
  precio: 649,
  idCategoria: 1,
  variantes: [
    { talla: 'M', color: 'Negro', stock: 2, imagenURL: '/uploads/productos/producto-1.png' },
    { talla: 'S', color: 'Negro', stock: 1 },
  ],
};

describe('API Administrar Catalogo', () => {
  let app: INestApplication<App>;
  let repo: RepositorioEnMemoria;
  const borradas: string[] = [];

  beforeEach(async () => {
    repo = new RepositorioEnMemoria();
    borradas.length = 0;
    const modulo = await Test.createTestingModule({ imports: [CatalogoModule] })
      .overrideProvider(CATALOGO_REPOSITORY).useValue(repo)
      .overrideProvider(ALMACENAMIENTO_IMAGENES).useValue({
        guardar: () => Promise.resolve('/uploads/productos/producto-nuevo.png'),
        eliminar: (url: string) => { borradas.push(url); return Promise.resolve(); },
      })
      .overrideProvider(USUARIO_REPOSITORY).useValue({
        buscarRol: (id: number) => Promise.resolve(id === 1 ? 'DUENA' : id === 2 ? 'VENDEDORA' : null),
      })
      .compile();
    app = modulo.createNestApplication();
    // Lo mismo que main.ts.
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
    app.useGlobalFilters(new DominioExceptionFilter());
    await app.init();
  });

  afterEach(() => app.close());

  it('requerimiento 3.1: la vendedora no puede entrar', async () => {
    await request(app.getHttpServer()).get('/boutique/productos').set('Authorization', VENDEDORA).expect(403);
    await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', VENDEDORA).send(VESTIDO).expect(403);
    // Sin sesion o con un token inventado responde 401.
    await request(app.getHttpServer()).get('/boutique/categorias').expect(401);
    await request(app.getHttpServer()).get('/boutique/categorias').set('Authorization', 'Bearer inventado.123').expect(401);
  });

  it('flujo basico: registra el producto y lo lista', async () => {
    const res = await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA).send(VESTIDO).expect(201);
    expect(res.body).toMatchObject({ nombre: 'Vestido midi floral', categoria: 'Vestidos', variantes: [{ talla: 'M' }, { talla: 'S', imagenURL: null }] });
    const lista = await request(app.getHttpServer()).get('/boutique/productos?nombre=VESTIDO&idCategoria=1').set('Authorization', DUENA).expect(200);
    expect(lista.body).toHaveLength(1);
  });

  it('2.2.4 A: responde 400 con el nombre del error para marcar el campo', async () => {
    const res = await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA).send({ ...VESTIDO, nombre: '  ', precio: 0 }).expect(400);
    expect(res.body.error).toBe('NombreInvalidoError');
    const precio = await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA).send({ ...VESTIDO, precio: 0 }).expect(400);
    expect(precio.body.error).toBe('PrecioInvalidoError');
  });

  it('rechaza tallas que no existen y campos de mas', async () => {
    await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA)
      .send({ ...VESTIDO, variantes: [{ talla: 'XXXL', color: 'Negro', stock: 1 }] }).expect(400);
    await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA)
      .send({ ...VESTIDO, descuento: 50 }).expect(400);
  });

  it('2.2.4 B y 2.2.5: sin variantes o con variantes repetidas', async () => {
    const sin = await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA).send({ ...VESTIDO, variantes: [] }).expect(400);
    expect(sin.body.error).toBe('ProductoSinVariantesError');
    const repetida = await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA)
      .send({ ...VESTIDO, variantes: [{ talla: 'M', color: 'Negro', stock: 1 }, { talla: 'M', color: 'negro', stock: 2 }] }).expect(400);
    expect(repetida.body.error).toBe('VarianteDuplicadaError');
  });

  it('2.2.2 y 2.2.7: elimina sin movimientos; con pedidos responde 409 y no borra', async () => {
    await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA).send(VESTIDO).expect(201);
    await request(app.getHttpServer()).post('/boutique/productos').set('Authorization', DUENA).send({ ...VESTIDO, nombre: 'Blusa de lino', idCategoria: 2 }).expect(201);
    repo.conMovimientos.add(2);

    const conPedidos = await request(app.getHttpServer()).delete('/boutique/productos/2').set('Authorization', DUENA).expect(409);
    expect(conPedidos.body.error).toBe('ProductoConMovimientosError');
    expect(repo.productos).toHaveLength(2);

    await request(app.getHttpServer()).delete('/boutique/productos/1').set('Authorization', DUENA).expect(204);
    expect(repo.productos.map((p) => p.idProducto)).toEqual([2]);
    expect(borradas).toEqual(['/uploads/productos/producto-1.png']);
    await request(app.getHttpServer()).delete('/boutique/productos/1').set('Authorization', DUENA).expect(404);
  });

  it('paso 8 y 2.2.6: sube una imagen valida y rechaza otro formato', async () => {
    const ok = await request(app.getHttpServer()).post('/boutique/imagenes').set('Authorization', DUENA)
      .attach('imagen', PNG, { filename: 'vestido.png', contentType: 'image/png' }).expect(201);
    expect(ok.body).toEqual({ imagenURL: '/uploads/productos/producto-nuevo.png' });

    const gif = await request(app.getHttpServer()).post('/boutique/imagenes').set('Authorization', DUENA)
      .attach('imagen', Buffer.from('GIF89a......'), { filename: 'vestido.gif', contentType: 'image/gif' }).expect(400);
    expect(gif.body.error).toBe('ImagenNoValidaError');
  });
});
