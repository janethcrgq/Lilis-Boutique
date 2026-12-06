// CU Administrar Pedidos: detalle de un pedido en el panel (paso 4) y sus
// acciones: aprobar pago (pasos 5-11), rechazar pago (2.2.3), cobrar y
// entregar (2.2.4), entregar (2.2.5), gestionar envio (2.2.6) y cancelar
// (2.2.7). El backend dice que botones son validos (accionesValidas).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, urlArchivo } from '../lib/api.js';
import { fechaHora, pesos, talla } from '../lib/formatos.js';
import {
  ERROR_GENERAL,
  ESTADOS_ENVIO,
  ESTADOS_PAGO,
  ESTADOS_PEDIDO,
  FORMAS_PAGO,
  PEDIDO_CAMBIO,
  SIN_PERMISO,
  entrega,
  esErrorGeneral,
} from '../lib/pedidosPanel.js';
import { Avisos, Foto, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaPanel } from '../componentes/Plantilla.jsx';

const MAX_MOTIVO = 300;

// Ventanas de confirmacion. conMotivo: pide el motivo obligatorio.
function ventanas(d) {
  const pago = d.pago;
  const queLePasaAlPago =
    pago && pago.estadoPago === 'APROBADO'
      ? `El pago de ${pesos(pago.monto)} quedará reembolsado: la boutique debe regresarle el dinero a la clienta.`
      : 'El pago pendiente quedará cancelado.';
  return {
    aprobar: {
      etiqueta: 'Aprobar pago',
      titulo: '¿Aprobar este pago?',
      texto: 'Revisa que el monto y el concepto del comprobante coincidan con el depósito en la cuenta de la boutique.',
      aceptar: 'Sí, aprobar',
      enCurso: 'Aprobando…',
      url: `/boutique/pedidos/${d.idPedido}/pago/aprobar`,
      listo: 'Pago aprobado',
      listoTexto: `El pedido quedó pagado y le avisamos a ${d.clienta.nombre} por correo.`,
    },
    rechazar: {
      etiqueta: 'Rechazar pago',
      claseEtiqueta: 'peligro',
      titulo: '¿Por qué se rechaza el pago?',
      texto: `Le enviaremos el motivo a ${d.clienta.nombre} para que suba otro comprobante antes de su fecha límite (${fechaHora(d.fechaLimitePago, ' ')}).`,
      conMotivo: true,
      placeholder: 'Ej. El monto del comprobante no coincide con el total del pedido.',
      aceptar: 'Rechazar pago',
      enCurso: 'Rechazando…',
      peligro: true,
      url: `/boutique/pedidos/${d.idPedido}/pago/rechazar`,
      listo: 'Pago rechazado',
      listoTexto: 'El pedido sigue pendiente de pago hasta su fecha límite. Le avisamos a la clienta por correo.',
    },
    cancelar: {
      etiqueta: 'Cancelar pedido',
      claseEtiqueta: 'peligro',
      titulo: '¿Cancelar este pedido?',
      texto: `Las prendas regresan al inventario. ${queLePasaAlPago} Le avisaremos a ${d.clienta.nombre} por correo con el motivo. Esta acción no se puede deshacer.`,
      conMotivo: true,
      placeholder: 'Ej. La clienta pidió cancelar su compra.',
      aceptar: 'Sí, cancelar pedido',
      enCurso: 'Cancelando…',
      peligro: true,
      url: `/boutique/pedidos/${d.idPedido}/cancelar`,
      listo: 'Pedido cancelado',
      listoTexto: 'Le avisamos a la clienta por correo.',
    },
  };
}

function Dato({ titulo, children }) {
  return (
    <>
      <dt>{titulo}</dt>
      <dd>{children}</dd>
    </>
  );
}

function Comprobante({ url }) {
  if (!url) {
    return <span className="meta">La clienta todavía no sube su comprobante.</span>;
  }
  return (
    <a className="archivo" style={{ padding: '6px 10px' }} href={urlArchivo(url)} target="_blank" rel="noopener noreferrer">
      <span className="ext">{url.split('.').pop().toUpperCase()}</span>Ver comprobante
    </a>
  );
}

export default function DetallePedidoPanel({ idPedido }) {
  const navegar = useNavigate();
  const { state } = useLocation();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [d, setD] = useState(null);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [noExiste, setNoExiste] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  // { tipo: 'aprobar' | 'rechazar' | 'cancelar', motivo, falta, error }
  const [ventana, setVentana] = useState(null);
  const campoMotivo = useRef(null);
  const botonRegresar = useRef(null);
  useTitulo(`${d?.numPedido ?? 'Pedido'} · Pedidos · Lili's Boutique`);

  // Paso 4.
  const cargar = useCallback(async () => {
    setFallo(false);
    try {
      setD(await api('GET', `/boutique/pedidos/${idPedido}`));
      return true;
    } catch (error) {
      if (error.estado === 403) {
        setSinPermiso(true);
      } else if (error.estado === 404) {
        setNoExiste(true);
      } else if (esErrorGeneral(error)) {
        setFallo(true);
        mostrarAviso('error', ERROR_GENERAL);
      } else {
        avisoDeError(error);
      }
      return false;
    }
  }, [idPedido, mostrarAviso, avisoDeError]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Cerrar la ventana con Escape (es lo mismo que "Regresar").
  useEffect(() => {
    function tecla(e) {
      if (e.key === 'Escape' && !trabajando) setVentana(null);
    }
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [trabajando]);

  useEffect(() => {
    if (!ventana) return;
    (ventana.tipo === 'aprobar' ? botonRegresar : campoMotivo).current?.focus();
    // Solo al abrir la ventana.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ventana?.tipo]);

  // Lo que pasa cuando el backend no hizo el cambio.
  async function alFallar(error, enVentana) {
    // 2.2.9 y 2.2.8: no se cambio nada; se muestra el pedido como esta ahora.
    if (error.estado === 409) {
      setVentana(null);
      await cargar();
      const titulo = error.error === 'PedidoCambioError' ? PEDIDO_CAMBIO : 'No se pudo completar.';
      const texto = error.error === 'PedidoCambioError' ? '' : error.message;
      mostrarAviso('alerta', titulo, texto);
      return;
    }
    if (error.estado === 403) {
      setVentana(null);
      setSinPermiso(true);
      return;
    }
    // 2.2.11 y 5.2: la ventana conserva el motivo para reintentar.
    const mensaje = esErrorGeneral(error) ? ERROR_GENERAL : error.message;
    if (enVentana) {
      setVentana((v) => v && { ...v, error: mensaje });
    } else {
      mostrarAviso('error', mensaje);
    }
  }

  async function hacer(metodo, url, cuerpo, listo, listoTexto, enVentana) {
    limpiarAvisos();
    setTrabajando(true);
    try {
      const nuevo = await api(metodo, url, cuerpo);
      setD(nuevo);
      setVentana(null);
      mostrarAviso('ok', listo, listoTexto);
    } catch (error) {
      await alFallar(error, enVentana);
    } finally {
      setTrabajando(false);
    }
  }

  function abrir(tipo) {
    limpiarAvisos();
    setVentana({ tipo, motivo: '', falta: false, error: null });
  }

  function aceptarVentana(e) {
    e.preventDefault();
    const conf = ventanas(d)[ventana.tipo];
    let cuerpo;
    if (conf.conMotivo) {
      const motivo = ventana.motivo.trim();
      // 2.2.3 y 2.2.7: sin motivo se marca el campo y no se hace nada.
      if (!motivo) {
        setVentana({ ...ventana, falta: true });
        campoMotivo.current?.focus();
        return;
      }
      cuerpo = { motivo };
    }
    hacer('POST', conf.url, cuerpo, conf.listo, conf.listoTexto, true);
  }

  // 2.2.4: cobrar y entregar en la boutique.
  function cobrarYEntregar() {
    hacer(
      'POST',
      `/boutique/pedidos/folios/${encodeURIComponent(d.pago.folio)}/cobrar-entregar`,
      undefined,
      'Pedido entregado',
      `Cobro de ${pesos(d.pago.monto)} registrado. Le enviamos a ${d.clienta.nombre} su comprobante de compra.`,
      false,
    );
  }

  // 2.2.5: entregar un pedido ya pagado.
  function entregar() {
    hacer(
      'POST',
      `/boutique/pedidos/${d.idPedido}/entregar`,
      undefined,
      'Pedido entregado',
      `Le enviamos a ${d.clienta.nombre} su comprobante de compra.`,
      false,
    );
  }

  // Si se llego desde la lista, se regresa a ella con su pestana y busqueda.
  const volver = (
    <Link
      className="enlace volver-pedidos"
      to="/panel/pedidos"
      onClick={(e) => {
        if (state?.desdeLista) {
          e.preventDefault();
          navegar(-1);
        }
      }}
    >
      ← Pedidos
    </Link>
  );

  if (sinPermiso || noExiste) {
    return (
      <PaginaPanel nav="PEDIDOS">
        {volver}
        <div className="sin-resultados">
          <h2>{sinPermiso ? SIN_PERMISO : 'No encontramos ese pedido.'}</h2>
        </div>
      </PaginaPanel>
    );
  }

  if (!d) {
    return (
      <PaginaPanel nav="PEDIDOS">
        {volver}
        <Avisos aviso={aviso} />
        {fallo && (
          <button type="button" className="btn sec chico" onClick={cargar}>
            Volver a intentar
          </button>
        )}
      </PaginaPanel>
    );
  }

  const acciones = new Set(d.accionesValidas);
  const estado = ESTADOS_PEDIDO[d.estadoPedido];
  const pago = d.pago;
  const estadoPago = pago ? ESTADOS_PAGO[pago.estadoPago] : null;
  const piezas = d.prendas.reduce((suma, p) => suma + p.cantidad, 0);
  const conf = ventana ? ventanas(d)[ventana.tipo] : null;

  return (
    <PaginaPanel nav="PEDIDOS">
      {volver}
      <div className="cabeza-pedido">
        <div>
          <p className="rotulo">Pedido</p>
          <h1 className="mono">{d.numPedido}</h1>
          <p className="meta">
            {fechaHora(d.fecha)} · {d.clienta.nombre}
          </p>
        </div>
        <span className={`estado ${estado.clase}`}>{estado.texto}</span>
      </div>

      <Avisos aviso={aviso} />

      <div className="detalle-pedido">
        <div>
          {/* Prendas y totales */}
          <div className="caja">
            <div className="cabeza">
              <h2>Prendas</h2>
              <span className="rotulo">{piezas === 1 ? '1 pieza' : `${piezas} piezas`}</span>
            </div>
            <ul className="prendas-pedido">
              {d.prendas.map((p, i) => (
                <li key={i}>
                  <span className="miniatura">
                    <Foto categoria={p.categoria} url={p.imagenURL} />
                  </span>
                  <div className="dos-lineas">
                    <b>{p.nombre}</b>
                    <small>
                      Talla {talla(p.talla)} · {p.color} · {p.cantidad} × {pesos(p.precioUnitario)}
                    </small>
                  </div>
                  <span className="mono">{pesos(p.cantidad * p.precioUnitario)}</span>
                </li>
              ))}
            </ul>
            <div className="totales">
              <div className="fila">
                <span>Subtotal</span>
                <span className="mono">{pesos(d.subtotal)}</span>
              </div>
              <div className="fila">
                <span>Envío</span>
                <span className="mono">{d.metodoEntrega === 'DOMICILIO' ? pesos(d.costoEnvio) : 'Recoge en boutique'}</span>
              </div>
            </div>
            <div className="total">
              <strong>TOTAL</strong>
              <span className="mono">{pesos(d.total)}</span>
            </div>
          </div>

          {/* Clienta y entrega */}
          <div className="caja">
            <h2>Clienta y entrega</h2>
            <dl className="datos">
              <Dato titulo="Clienta">{d.clienta.nombre}</Dato>
              <Dato titulo="Correo">{d.clienta.correo}</Dato>
              {d.clienta.telefono && <Dato titulo="Teléfono">{d.clienta.telefono}</Dato>}
              <Dato titulo="Entrega">{entrega(d.metodoEntrega)}</Dato>
              {d.envio && (
                <>
                  <Dato titulo="Dirección">
                    {d.envio.direccion}
                    {d.envio.referencias && <small className="meta bloque-chico">{d.envio.referencias}</small>}
                  </Dato>
                  <Dato titulo="Zona">{d.envio.zona}</Dato>
                  <Dato titulo="Estado del envío">{ESTADOS_ENVIO[d.envio.estadoEnvio] ?? d.envio.estadoEnvio}</Dato>
                  {d.envio.nombreRepartidor && <Dato titulo="Repartidor">{d.envio.nombreRepartidor}</Dato>}
                  {d.envio.placas && <Dato titulo="Placas">{d.envio.placas}</Dato>}
                </>
              )}
              {d.estadoPedido === 'PAGADO' && d.metodoEntrega === 'RECOGER_EN_BOUTIQUE' && (
                <Dato titulo="Recoger">
                  <span className="estado pagado">Listo para recoger</span>
                </Dato>
              )}
            </dl>
          </div>
        </div>

        <aside>
          {/* Pago */}
          <div className="caja lila">
            <div className="cabeza">
              <h2>Pago</h2>
              {estadoPago && <span className={`estado ${estadoPago.clase}`}>{estadoPago.texto}</span>}
            </div>
            {pago ? (
              <dl className="datos datos-pago">
                <Dato titulo="Forma de pago">{FORMAS_PAGO[pago.metodo]}</Dato>
                <Dato titulo="Monto">
                  <span className="mono">{pesos(pago.monto)}</span>
                </Dato>
                {pago.metodo === 'TRANSFERENCIA' && (
                  <>
                    <Dato titulo="Referencia">
                      <span className="mono">{pago.numeroReferencia || '—'}</span>
                    </Dato>
                    <Dato titulo="Comprobante">
                      <Comprobante url={pago.comprobanteURL} />
                    </Dato>
                  </>
                )}
                {pago.folio && (
                  <Dato titulo="Folio">
                    <span className="mono">{pago.folio}</span>
                  </Dato>
                )}
                {d.estadoPedido === 'PENDIENTE_DE_PAGO' && <Dato titulo="Fecha límite">{fechaHora(d.fechaLimitePago, ' ')}</Dato>}
                {pago.fechaAprobacion && <Dato titulo="Aprobado">{fechaHora(pago.fechaAprobacion, ' ')}</Dato>}
              </dl>
            ) : (
              <p className="meta">Este pedido no tiene pago registrado.</p>
            )}

            {d.pagosAnteriores.length > 0 && (
              <div className="pagos-anteriores">
                <p className="rotulo">Pagos anteriores</p>
                <ul>
                  {d.pagosAnteriores.map((p) => (
                    <li key={p.idPago}>
                      <span>
                        {FORMAS_PAGO[p.metodo]} · {pesos(p.monto)} · {ESTADOS_PAGO[p.estadoPago].texto.toLowerCase()}
                      </span>
                      {p.motivoRechazo && <small className="meta">Motivo: {p.motivoRechazo}</small>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {d.motivoCancelacion && (
            <div className="caja motivo-cancelacion">
              <p className="rotulo">Motivo de la cancelación</p>
              <p>{d.motivoCancelacion}</p>
            </div>
          )}

          {/* Paso 4: solo los botones validos */}
          {acciones.size > 0 && (
            <div className="acciones-pedido">
              {acciones.has('APROBAR_PAGO') && (
                <button type="button" className="btn" disabled={trabajando} onClick={() => abrir('aprobar')}>
                  Aprobar pago
                </button>
              )}
              {acciones.has('RECHAZAR_PAGO') && (
                <button type="button" className="btn sec" disabled={trabajando} onClick={() => abrir('rechazar')}>
                  Rechazar pago
                </button>
              )}
              {acciones.has('COBRAR_Y_ENTREGAR') && (
                <>
                  <div className="caja cobrar">
                    <p className="rotulo">Total a cobrar</p>
                    <p className="folio mono">{pesos(pago.monto)}</p>
                    <p className="meta">Cobra con tarjeta o en efectivo y entrega las prendas.</p>
                  </div>
                  <button type="button" className="btn" disabled={trabajando} onClick={cobrarYEntregar}>
                    {trabajando ? 'Registrando…' : 'Cobrar y entregar'}
                  </button>
                </>
              )}
              {acciones.has('ENTREGAR') && (
                <button type="button" className="btn" disabled={trabajando} onClick={entregar}>
                  {trabajando ? 'Registrando…' : 'Entregar'}
                </button>
              )}
              {acciones.has('GESTIONAR_ENVIO') && (
                <>
                  {/* 2.2.6: el CU Gestionar Envíos todavía no tiene pantalla */}
                  <button type="button" className="btn" disabled title="Gestionar Envíos todavía no está disponible">
                    Gestionar envío
                  </button>
                  <p className="meta centro">Gestionar Envíos todavía no está disponible.</p>
                </>
              )}
              {acciones.has('CANCELAR') && (
                <button type="button" className="accion peligro cancelar-pedido" disabled={trabajando} onClick={() => abrir('cancelar')}>
                  Cancelar pedido
                </button>
              )}
            </div>
          )}
        </aside>
      </div>

      {ventana && conf && (
        <div
          className="modal-fondo"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-titulo"
          onClick={(e) => e.target === e.currentTarget && !trabajando && setVentana(null)}
        >
          <form className="modal" noValidate onSubmit={aceptarVentana}>
            <p className={`rotulo ${conf.claseEtiqueta ?? ''}`}>{conf.etiqueta}</p>
            <h2 id="modal-titulo">{conf.titulo}</h2>
            {/* Paso 6: numero de pedido, referencia y monto */}
            <dl className="datos resumen-modal">
              <Dato titulo="Pedido">
                <span className="mono">{d.numPedido}</span>
              </Dato>
              {pago?.numeroReferencia && (
                <Dato titulo="Referencia">
                  <span className="mono">{pago.numeroReferencia}</span>
                </Dato>
              )}
              <Dato titulo="Monto">
                <span className="mono">{pesos(pago ? pago.monto : d.total)}</span>
              </Dato>
            </dl>
            <p className="texto">{conf.texto}</p>

            {conf.conMotivo && (
              <div className={ventana.falta ? 'campo error' : 'campo'}>
                <label htmlFor="motivo">Motivo (obligatorio)</label>
                <textarea
                  id="motivo"
                  ref={campoMotivo}
                  rows={3}
                  maxLength={MAX_MOTIVO}
                  placeholder={conf.placeholder}
                  value={ventana.motivo}
                  onChange={(e) => setVentana({ ...ventana, motivo: e.target.value, falta: false })}
                />
                {ventana.falta ? (
                  <p className="ayuda">Escribe el motivo.</p>
                ) : (
                  <p className="meta der">
                    {ventana.motivo.length}/{MAX_MOTIVO}
                  </p>
                )}
              </div>
            )}

            {ventana.error && (
              <div className="aviso error">
                <div>
                  <b>{ventana.error}</b>
                </div>
              </div>
            )}

            <div className="botones-modal">
              <button type="button" className="btn sec chico" ref={botonRegresar} disabled={trabajando} onClick={() => setVentana(null)}>
                Regresar
              </button>
              <button type="submit" className={conf.peligro ? 'btn chico peligro' : 'btn chico'} disabled={trabajando}>
                {trabajando ? conf.enCurso : conf.aceptar}
              </button>
            </div>
          </form>
        </div>
      )}
    </PaginaPanel>
  );
}
