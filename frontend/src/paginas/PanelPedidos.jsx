// CU Administrar Pedidos: lista de pedidos del panel (pasos 1-3) con sus
// pestanas de estado y el buscador (2.2.1 y 2.2.2). Un folio CE-… abre
// directo el pedido para cobrar y entregar (2.2.4 pasos 1-2).
// El detalle y sus acciones estan en DetallePedidoPanel.jsx.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { fechaHora, pesos } from '../lib/formatos.js';
import {
  ERROR_GENERAL,
  ESTADOS_PAGO,
  ESTADOS_PEDIDO,
  FORMAS_PAGO,
  PESTANAS,
  SIN_PERMISO,
  entrega,
  esErrorGeneral,
  esFolio,
  normalizarFolio,
} from '../lib/pedidosPanel.js';
import { Avisos, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaPanel } from '../componentes/Plantilla.jsx';

export default function PanelPedidos() {
  useTitulo("Pedidos · Lili's Boutique");
  const navegar = useNavigate();
  // La pestana, la busqueda y la pagina van en la direccion, asi al regresar
  // del detalle la lista queda como estaba.
  const [params, setParams] = useSearchParams();
  const estado = params.get('estado') || 'por-atender';
  const buscar = params.get('buscar') || '';
  const pagina = Number(params.get('pagina')) || 1;

  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [texto, setTexto] = useState(buscar);
  const [lista, setLista] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [folioNoExiste, setFolioNoExiste] = useState(false);
  const campoBuscar = useRef(null);

  const cambiar = useCallback(
    (cambios) => {
      const nuevos = { estado, buscar, pagina: 1, ...cambios };
      const limpios = {};
      if (nuevos.estado !== 'por-atender') limpios.estado = nuevos.estado;
      if (nuevos.buscar) limpios.buscar = nuevos.buscar;
      if (nuevos.pagina > 1) limpios.pagina = String(nuevos.pagina);
      setParams(limpios);
    },
    [estado, buscar, setParams],
  );

  // Paso 2 (y 2.2.1 paso 2): consultar los pedidos.
  const cargar = useCallback(async () => {
    setCargando(true);
    setFallo(false);
    const filtros = new URLSearchParams({ estado, pagina: String(pagina) });
    if (buscar) filtros.set('buscar', buscar);
    try {
      setLista(await api('GET', `/boutique/pedidos?${filtros}`));
    } catch (error) {
      if (error.estado === 403) {
        setSinPermiso(true);
      } else if (esErrorGeneral(error)) {
        // 2.2.11
        setFallo(true);
        mostrarAviso('error', ERROR_GENERAL, error.estado === 0 ? error.message : '');
      } else {
        avisoDeError(error);
      }
    } finally {
      setCargando(false);
    }
  }, [estado, buscar, pagina, mostrarAviso, avisoDeError]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    setTexto(buscar);
  }, [buscar]);

  async function alBuscar(e) {
    e.preventDefault();
    limpiarAvisos();
    setFolioNoExiste(false);
    const limpio = texto.trim();

    // 2.2.4: la clienta muestra su folio de pago contra entrega.
    if (esFolio(limpio)) {
      try {
        const detalle = await api('GET', `/boutique/pedidos/folios/${encodeURIComponent(normalizarFolio(limpio))}`);
        navegar(`/panel/pedidos/${detalle.idPedido}`, { state: { desdeLista: true } });
      } catch (error) {
        if (error.estado === 404) {
          setFolioNoExiste(true);
        } else if (esErrorGeneral(error)) {
          mostrarAviso('error', ERROR_GENERAL);
        } else {
          avisoDeError(error);
        }
      }
      return;
    }
    cambiar({ buscar: limpio });
  }

  // 2.2.2: "Limpiar búsqueda" regresa al paso 2 del flujo basico.
  function limpiarBusqueda() {
    setTexto('');
    setFolioNoExiste(false);
    limpiarAvisos();
    setParams({});
    campoBuscar.current?.focus();
  }

  if (sinPermiso) {
    return (
      <PaginaPanel nav="PEDIDOS">
        <div className="sin-resultados">
          <h2>{SIN_PERMISO}</h2>
        </div>
      </PaginaPanel>
    );
  }

  const pedidos = lista ? lista.pedidos : [];
  const filtrando = Boolean(buscar) || estado !== 'por-atender';

  return (
    <PaginaPanel nav="PEDIDOS">
      <section className="panel-pedidos">
        <h1>Pedidos</h1>
        <p className="sub">Revisa los pedidos de la tienda en línea y dales seguimiento hasta que la clienta recibe sus prendas.</p>

        <div className="tabs pestanas-pedidos" role="tablist">
          {PESTANAS.map((p) => (
            <button
              key={p.valor}
              type="button"
              role="tab"
              aria-selected={p.valor === estado}
              className={p.valor === estado ? 'sel' : undefined}
              onClick={() => {
                limpiarAvisos();
                cambiar({ estado: p.valor });
              }}
            >
              {p.texto}
              {p.valor === estado && lista && <i>{lista.total}</i>}
            </button>
          ))}
        </div>

        <form className="buscar-pedidos" role="search" noValidate onSubmit={alBuscar}>
          <div className={folioNoExiste ? 'campo error' : 'campo'}>
            <label htmlFor="buscar">Buscar</label>
            <input
              id="buscar"
              ref={campoBuscar}
              type="search"
              placeholder="Número de pedido (LB-…), clienta o folio de pago (CE-…)"
              autoComplete="off"
              maxLength={100}
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                setFolioNoExiste(false);
              }}
            />
            {folioNoExiste && <p className="ayuda">No hay un pago pendiente con ese folio.</p>}
          </div>
          <button type="submit" className="btn sec chico">
            Buscar
          </button>
          {(buscar || texto) && (
            <button type="button" className="enlace" onClick={limpiarBusqueda}>
              Limpiar búsqueda
            </button>
          )}
        </form>

        <Avisos aviso={aviso} />
        {fallo && (
          <button type="button" className="btn sec chico" onClick={cargar}>
            Volver a intentar
          </button>
        )}

        {pedidos.length > 0 && (
          <div className="tabla-desliza">
            <table className={cargando ? 'tabla-pedidos cargando' : 'tabla-pedidos'}>
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Clienta</th>
                  <th>Fecha</th>
                  <th className="der">Total</th>
                  <th>Entrega</th>
                  <th>Pago</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pedidos.map((p) => {
                  const estadoPedido = ESTADOS_PEDIDO[p.estadoPedido];
                  const estadoPago = p.estadoPago ? ESTADOS_PAGO[p.estadoPago] : null;
                  return (
                    <tr key={p.idPedido}>
                      <td className="mono">{p.numPedido}</td>
                      <td>{p.clienta}</td>
                      <td>{fechaHora(p.fecha, ' ')}</td>
                      <td className="mono der">{pesos(p.total)}</td>
                      <td>{entrega(p.metodoEntrega)}</td>
                      <td>
                        <div className="dos-lineas">
                          <span>{p.formaPago ? FORMAS_PAGO[p.formaPago] : '—'}</span>
                          {estadoPago && <small>{estadoPago.texto}</small>}
                        </div>
                      </td>
                      <td>
                        <span className={`estado ${estadoPedido.clase}`}>{estadoPedido.texto}</span>
                      </td>
                      <td>
                        <div className="acciones-tabla">
                          <Link className="accion" to={`/panel/pedidos/${p.idPedido}`} state={{ desdeLista: true }}>
                            Ver
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 2.2.2 */}
        {lista && pedidos.length === 0 && (
          <div className="sin-resultados">
            <h2>{filtrando ? 'No hay pedidos que coincidan' : 'No hay pedidos por atender'}</h2>
            {filtrando && (
              <>
                <p className="meta">Prueba con otro número de pedido, nombre o folio, o elige otra pestaña.</p>
                <button type="button" className="btn sec chico" onClick={limpiarBusqueda}>
                  Limpiar búsqueda
                </button>
              </>
            )}
          </div>
        )}

        {/* Requerimiento 3.5: de 20 en 20 */}
        {lista && lista.total > 0 && (
          <div className="pie-tabla">
            <p className="meta">
              {`Mostrando ${(lista.pagina - 1) * lista.porPagina + 1}–${(lista.pagina - 1) * lista.porPagina + pedidos.length} de ${lista.total} ${lista.total === 1 ? 'pedido' : 'pedidos'}`}
            </p>
            {lista.totalPaginas > 1 && (
              <div className="paginas">
                <button type="button" className="btn sec chico" disabled={pagina <= 1} onClick={() => cambiar({ pagina: pagina - 1 })}>
                  Anterior
                </button>
                <span className="meta">
                  Página {lista.pagina} de {lista.totalPaginas}
                </span>
                <button
                  type="button"
                  className="btn sec chico"
                  disabled={pagina >= lista.totalPaginas}
                  onClick={() => cambiar({ pagina: pagina + 1 })}
                >
                  Siguiente
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </PaginaPanel>
  );
}
