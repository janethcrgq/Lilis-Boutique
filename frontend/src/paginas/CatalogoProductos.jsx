// CU Administrar Catalogo de Productos (solo la Duena): ver el catalogo, buscarlo,
// filtrarlo por categoria y eliminar productos. Agregar y editar estan en FormularioProducto.
// Pantallas 09-A, 09-C, 09-D, 09-F, 09-G y 09-H del prototipo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiPanel } from '../lib/api.js';
import { pesos, talla } from '../lib/formatos.js';
import { Avisos, Foto, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaPanel } from '../componentes/Plantilla.jsx';
import SinPermiso from './SinPermiso.jsx';

function piezas(p) {
  return p.variantes.reduce((suma, v) => suma + v.stock, 0);
}

// Lista sin repetidos: ['M', 'S', 'M'] -> 'M, S'
function sinRepetir(valores) {
  return [...new Set(valores)].join(', ');
}

function variantes(n) {
  return `${n} ${n === 1 ? 'variante' : 'variantes'}`;
}

function resumenProducto(p) {
  const n = piezas(p);
  return `${p.nombre} · precio ${pesos(p.precio)} · ${variantes(p.variantes.length)} · ${n} ${n === 1 ? 'pieza' : 'piezas'} en existencia`;
}

function Miniatura({ p }) {
  const conImagen = p.variantes.find((v) => v.imagenURL);
  return (
    <span className="miniatura">
      <Foto categoria={p.categoria} url={conImagen ? conImagen.imagenURL : null} />
    </span>
  );
}

function Existencia({ p }) {
  const total = piezas(p);
  if (total === 0) {
    return <span className="agotado">Agotado</span>;
  }
  return <span className={total === 1 ? 'mono existencia-poca' : 'mono'}>{`${total} ${total === 1 ? 'pza' : 'pzas'}`}</span>;
}

export default function CatalogoProductos() {
  useTitulo("Catálogo de productos · Lili's Boutique");
  const navegar = useNavigate();
  const [params, setParams] = useSearchParams();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [categorias, setCategorias] = useState([]);
  const [todos, setTodos] = useState(null); // el catalogo completo, para el resumen de arriba
  const [productos, setProductos] = useState([]); // lo que se ve en la tabla
  const [idCategoria, setIdCategoria] = useState('');
  const [texto, setTexto] = useState('');
  const [resaltar, setResaltar] = useState(null); // id del producto recien guardado
  const [sinPermiso, setSinPermiso] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [modal, setModal] = useState(null);
  const [aceptando, setAceptando] = useState(false);
  const espera = useRef(null);
  const campoBuscar = useRef(null);
  const botonCancelar = useRef(null);

  // ---------- Flujo 2.2.3: buscar y filtrar ----------
  const buscar = useCallback(
    async (textoBuscado, categoria, catalogo) => {
      const limpio = textoBuscado.trim();
      if (!limpio && !categoria) {
        setProductos(catalogo);
        return;
      }
      const filtros = new URLSearchParams();
      if (limpio) filtros.set('nombre', limpio);
      if (categoria) filtros.set('idCategoria', categoria);
      try {
        setProductos(await apiPanel('GET', `/boutique/productos?${filtros}`));
      } catch (error) {
        avisoDeError(error);
      }
    },
    [avisoDeError],
  );

  // ---------- Paso 2 ----------
  const cargar = useCallback(async () => {
    limpiarAvisos();
    setFallo(false);
    let leidas;
    let catalogo;
    try {
      [leidas, catalogo] = await Promise.all([apiPanel('GET', '/boutique/categorias'), apiPanel('GET', '/boutique/productos')]);
    } catch (error) {
      if (error.estado === 403) {
        setSinPermiso(true);
        return;
      }
      avisoDeError(error);
      setFallo(true);
      return;
    }
    setCategorias(leidas);
    setTodos(catalogo);
    setProductos(catalogo);

    // Al volver del formulario: /panel/catalogo?guardado=registrado&producto=7
    const guardado = params.get('guardado');
    if (guardado) {
      const id = Number(params.get('producto'));
      const producto = catalogo.find((p) => p.idProducto === id);
      setResaltar(id);
      const titulo = guardado === 'actualizado' ? 'Producto actualizado correctamente.' : 'Producto registrado correctamente.';
      mostrarAviso('ok', titulo, producto ? resumenProducto(producto) : '');
      setParams({}, { replace: true });
    }
    // Solo al entrar; params se lee una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limpiarAvisos, avisoDeError, mostrarAviso]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => () => clearTimeout(espera.current), []);

  // Cerrar la ventana con Escape.
  useEffect(() => {
    function tecla(e) {
      if (e.key === 'Escape') setModal(null);
    }
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, []);

  useEffect(() => {
    if (modal) botonCancelar.current?.focus();
  }, [modal]);

  function escribir(valor) {
    setTexto(valor);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => buscar(valor, idCategoria, todos), 300);
  }

  function elegirCategoria(id) {
    setIdCategoria(id);
    buscar(texto, id, todos);
  }

  function limpiarBusqueda() {
    setTexto('');
    setIdCategoria('');
    setProductos(todos);
    campoBuscar.current?.focus();
  }

  async function recargarSinAviso() {
    let catalogo;
    try {
      catalogo = await apiPanel('GET', '/boutique/productos');
    } catch (error) {
      avisoDeError(error);
      return;
    }
    setTodos(catalogo);
    await buscar(texto, idCategoria, catalogo);
  }

  // ---------- Flujo 2.2.2: eliminar ----------
  function pedirConfirmacion(p) {
    const n = p.variantes.length;
    setAceptando(false);
    setModal({
      producto: p,
      etiqueta: 'Eliminar producto',
      claseEtiqueta: 'peligro',
      titulo: '¿Eliminar este producto?',
      texto: `Se eliminarán el producto y ${n === 1 ? 'su variante' : `sus ${n} variantes`} (talla, color, imagen y existencia). Esta acción no se puede deshacer.`,
      cancelar: 'Cancelar',
      aceptar: 'Sí, eliminar',
      peligro: true,
      alAceptar: () => eliminar(p),
    });
  }

  async function eliminar(p) {
    setAceptando(true);
    try {
      await apiPanel('DELETE', `/boutique/productos/${p.idProducto}`);
    } catch (error) {
      setAceptando(false);
      if (error.estado === 409) {
        // Flujo 2.2.7: el producto tiene pedidos; no se elimino nada.
        setModal({
          producto: p,
          etiqueta: 'No se puede eliminar',
          claseEtiqueta: 'alerta',
          titulo: 'Este producto tiene pedidos',
          texto: error.message,
          cancelar: 'Cerrar',
          aceptar: 'Editar existencia',
          peligro: false,
          alAceptar: () => navegar(`/panel/productos/${p.idProducto}`),
        });
        return;
      }
      setModal(null);
      if (error.estado === 403) {
        setSinPermiso(true);
        return;
      }
      if (error.estado === 404) {
        mostrarAviso('info', 'Ese producto ya no existe.', 'Alguien más lo eliminó. Actualizamos el catálogo.');
        await recargarSinAviso();
        return;
      }
      // Flujo 2.2.8: no se borro nada.
      mostrarAviso('alerta', 'No se pudo eliminar el producto.', `${error.message} El catálogo sigue igual; puedes intentarlo de nuevo.`);
      return;
    }
    setModal(null);
    setResaltar(null);
    await recargarSinAviso();
    mostrarAviso('ok', 'Producto eliminado correctamente.', `${p.nombre} ya no aparece en la tienda.`);
  }

  if (sinPermiso) {
    return (
      <PaginaPanel nav="CATÁLOGO">
        <SinPermiso />
      </PaginaPanel>
    );
  }

  const lista = todos || [];
  const totalVariantes = lista.reduce((suma, p) => suma + p.variantes.length, 0);
  const totalPiezas = lista.reduce((suma, p) => suma + piezas(p), 0);
  const agotados = lista.filter((p) => piezas(p) === 0).length;
  const enCategorias = new Set(lista.map((p) => p.categoria)).size;
  const categoria = categorias.find((c) => String(c.idCategoria) === String(idCategoria));
  const partes = [];
  if (categoria) partes.push(`Categoría: ${categoria.nombre}`);
  if (texto.trim()) partes.push(`Búsqueda: "${texto.trim()}"`);
  const vacio = lista.length === 0 && !texto.trim() && !idCategoria;

  return (
    <PaginaPanel nav="CATÁLOGO">
      <section>
        <h1>Catálogo de productos</h1>
        <p className="sub">
          {todos
            ? `${lista.length} ${lista.length === 1 ? 'producto' : 'productos'} · ${categorias.length} categorías`
            : '\u00a0'}
        </p>

        <Avisos aviso={aviso} />
        {fallo && (
          <button type="button" className="btn sec chico" onClick={cargar}>
            Volver a intentar
          </button>
        )}

        <form className="periodo herramientas" role="search" noValidate onSubmit={(e) => e.preventDefault()}>
          <div className="campo buscador">
            <label htmlFor="buscar">Buscar</label>
            <input
              id="buscar"
              ref={campoBuscar}
              type="search"
              placeholder="Nombre del producto…"
              autoComplete="off"
              maxLength={100}
              value={texto}
              onChange={(e) => escribir(e.target.value)}
            />
          </div>
          <div>
            <p className="rotulo">Categoría</p>
            <div className="seg">
              {[{ idCategoria: '', nombre: 'Todas' }, ...categorias].map((c) => (
                <button
                  key={c.idCategoria}
                  type="button"
                  className={String(c.idCategoria) === String(idCategoria) ? 'sel' : undefined}
                  onClick={() => elegirCategoria(String(c.idCategoria))}
                >
                  {c.nombre}
                </button>
              ))}
            </div>
          </div>
          {/* Paso 3 */}
          <Link className="btn chico agregar" to="/panel/productos/nuevo">
            + Agregar producto
          </Link>
        </form>

        <div className="kpis">
          <div className="caja lila kpi">
            <p className="rotulo">Productos</p>
            <p className="cifra grande">{lista.length}</p>
            <p className="meta">{`En ${enCategorias} ${enCategorias === 1 ? 'categoría' : 'categorías'}`}</p>
          </div>
          <div className="caja kpi">
            <p className="rotulo">Variantes</p>
            <p className="cifra">{totalVariantes}</p>
            <p className="meta">Combinaciones de talla y color</p>
          </div>
          <div className="caja kpi">
            <p className="rotulo">Piezas en existencia</p>
            <p className="cifra">{totalPiezas}</p>
            <p className="meta" style={agotados === 0 ? undefined : { color: 'var(--color-error)' }}>
              {agotados === 0
                ? 'Ningún producto agotado'
                : `${agotados} ${agotados === 1 ? 'producto agotado' : 'productos agotados'}`}
            </p>
          </div>
        </div>

        {/* Paso 2 */}
        <div className="caja">
          <div className="cabeza">
            <h2>Productos</h2>
            <span className="meta">{partes.length ? partes.join(' · ') : 'Ordenados por nombre'}</span>
          </div>
          {productos.length > 0 && (
            <table className="tabla-catalogo">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="ocultar-movil">Categoría</th>
                  <th>Precio</th>
                  <th className="ocultar-movil">Variantes</th>
                  <th>Existencia</th>
                  <th className="der">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => (
                  <tr key={p.idProducto} className={p.idProducto === resaltar ? 'resaltada' : undefined}>
                    <td>
                      <div className="producto-celda">
                        <Miniatura p={p} />
                        <div className="dos-lineas">
                          <b>{p.nombre}</b>
                          <small>{p.descripcion}</small>
                        </div>
                      </div>
                    </td>
                    <td className="ocultar-movil">{p.categoria}</td>
                    <td className="mono">{pesos(p.precio)}</td>
                    <td className="ocultar-movil">
                      <div className="dos-lineas">
                        <span>{variantes(p.variantes.length)}</span>
                        <small>
                          {sinRepetir(p.variantes.map((v) => talla(v.talla)))} · {sinRepetir(p.variantes.map((v) => v.color))}
                        </small>
                      </div>
                    </td>
                    <td>
                      <Existencia p={p} />
                    </td>
                    <td>
                      <div className="acciones-tabla">
                        <Link className="accion" to={`/panel/productos/${p.idProducto}`}>
                          Editar
                        </Link>
                        <button type="button" className="accion peligro" onClick={() => pedirConfirmacion(p)}>
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {todos && productos.length === 0 && (
            <div className="sin-resultados">
              <h2>No se encontraron productos</h2>
              <p className="meta">
                {vacio
                  ? 'Todavía no hay productos. Usa "+ Agregar producto" para registrar el primero.'
                  : 'Prueba con otro nombre o elige otra categoría.'}
              </p>
              {!vacio && (
                <button type="button" className="btn sec chico" onClick={limpiarBusqueda}>
                  Limpiar búsqueda
                </button>
              )}
            </div>
          )}
          <div className="pie-tabla">
            <p className="meta">
              {todos &&
                (productos.length === lista.length
                  ? `Mostrando ${lista.length} ${lista.length === 1 ? 'producto' : 'productos'}`
                  : `Mostrando ${productos.length} de ${lista.length} productos`)}
            </p>
          </div>
        </div>
      </section>

      {/* Flujos 2.2.2 (confirmar) y 2.2.7 (producto con pedidos) */}
      {modal && (
        <div
          className="modal-fondo"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-titulo"
          onClick={(e) => e.target === e.currentTarget && setModal(null)}
        >
          <div className="modal">
            <p className={`rotulo ${modal.claseEtiqueta}`}>{modal.etiqueta}</p>
            <h2 id="modal-titulo">{modal.titulo}</h2>
            <div className="producto-celda">
              <Miniatura p={modal.producto} />
              <div className="dos-lineas">
                <b>{modal.producto.nombre}</b>
                <small>
                  {modal.producto.categoria} · {pesos(modal.producto.precio)} · {variantes(modal.producto.variantes.length)}
                </small>
              </div>
            </div>
            <p className="texto">{modal.texto}</p>
            <div className="botones-modal">
              <button type="button" className="btn sec chico" ref={botonCancelar} onClick={() => setModal(null)}>
                {modal.cancelar}
              </button>
              <button
                type="button"
                className={modal.peligro ? 'btn chico peligro' : 'btn chico'}
                disabled={aceptando}
                onClick={modal.alAceptar}
              >
                {aceptando && modal.peligro ? 'Eliminando…' : modal.aceptar}
              </button>
            </div>
          </div>
        </div>
      )}
    </PaginaPanel>
  );
}
