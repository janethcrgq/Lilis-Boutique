// Estado del pedido: pagado, tarjeta rechazada (2.2.5), pasarela caida (2.2.7),
// transferencia con su comprobante (2.2.3), folio de pago en boutique y cancelado.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, urlArchivo } from '../lib/api.js';
import { borrar, guardar, leer } from '../lib/almacen.js';
import { fechaHora, pesos, prendas } from '../lib/formatos.js';
import { tokenizarTarjeta } from '../lib/tarjeta.js';
import { Avisos, Icono, PesosGrande, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { MiniPrendas } from '../componentes/MiniPrendas.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';

const TIPOS_COMPROBANTE = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WEBP', 'application/pdf': 'PDF' };
const MAXIMO_BYTES = 5 * 1024 * 1024;

function elegirEstado(datos, resultado) {
  const pago = datos.pago;
  if (datos.estadoPedido === 'CANCELADO') return 'cancelado';
  if (datos.estadoPedido !== 'PENDIENTE_DE_PAGO') return 'pagado';
  if (pago.metodo === 'TRANSFERENCIA') return pago.comprobanteURL ? 'comprobante' : 'transferencia';
  if (pago.metodo === 'CONTRA_ENTREGA') return 'folio';
  if (resultado === 'sin_conexion') return 'sin-conexion';
  return 'rechazada';
}

function fechaLimite(datos) {
  return fechaHora(datos.fechaLimitePago).replace(' · ', ' a las ');
}

function textoEntrega(datos) {
  if (datos.metodoEntrega === 'RECOGER_EN_BOUTIQUE') {
    return 'Recoger en boutique · Centro de Cd. Obregón';
  }
  return datos.direccion ? `Envío a domicilio · ${datos.direccion}` : 'Envío a domicilio';
}

function piezas(datos) {
  return datos.prendas.reduce((suma, p) => suma + p.cantidad, 0);
}

// ---------- Resumen del lado derecho ----------
function Resumen({ datos, tipo }) {
  const cuantas = <span className="rotulo">{prendas(piezas(datos))}</span>;
  const pendiente = <span className="estado pendiente">Pendiente de pago</span>;
  const titulos = {
    pagado: (
      <>
        <h2>Tu pedido</h2>
        {cuantas}
      </>
    ),
    pendiente: (
      <>
        <h2>Pedido {datos.numPedido}</h2>
        {pendiente}
      </>
    ),
    transferencia: (
      <>
        <h2>Pedido {datos.numPedido}</h2>
        {pendiente}
      </>
    ),
    cancelado: (
      <>
        <h2>Prendas</h2>
        {cuantas}
      </>
    ),
  };
  const etiqueta = tipo === 'pagado' ? 'Total pagado' : 'Total';

  return (
    <aside className="lado">
      <div className="cabeza">{titulos[tipo]}</div>
      <MiniPrendas prendas={datos.prendas} />
      {(tipo === 'pagado' || tipo === 'transferencia') && (
        <div className="totales">
          <div className="fila">
            <span>Subtotal</span>
            <span className="mono">{pesos(datos.subtotal)}</span>
          </div>
          {datos.metodoEntrega === 'RECOGER_EN_BOUTIQUE' ? (
            <div className="fila cortesia">
              <span>Recoger en boutique</span>
              <span className="mono">GRATIS</span>
            </div>
          ) : (
            <div className="fila">
              <span>Envío{datos.zona ? ` (zona ${datos.zona})` : ''}</span>
              <span className="mono">{pesos(datos.costoEnvio)}</span>
            </div>
          )}
        </div>
      )}
      <div className="total">
        <strong>{etiqueta.toUpperCase()}</strong>
        <span className={tipo === 'cancelado' ? 'tachado' : undefined}>
          <PesosGrande n={datos.total} />
        </span>
      </div>
    </aside>
  );
}

// ---------- 06-A Pagado ----------
function Pagado({ datos }) {
  const pago = datos.pago;
  useEffect(() => borrar('lb.reserva'), []);

  const formas = { TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', CONTRA_ENTREGA: 'Pago en boutique' };
  let forma = pago ? formas[pago.metodo] : 'Pago';
  const lbPago = leer('lb.pago');
  if (pago && pago.metodo === 'TARJETA' && lbPago && lbPago.terminacion) {
    forma += ' terminación ' + lbPago.terminacion;
  }

  return (
    <div className="dos">
      <div>
        <div className="circulo ok mediano">
          <Icono nombre="check" />
        </div>
        <h1>¡Gracias, {datos.nombreClienta}! Tu pedido está pagado.</h1>
        <p className="sub">Te enviamos la confirmación a {datos.correoClienta}.</p>
        <div className="caja">
          <dl className="datos">
            <dt>Pedido</dt>
            <dd className="mono">{datos.numPedido}</dd>
            <dt>Estado</dt>
            <dd>
              <span className="estado pagado">
                {{ PAGADO: 'Pagado', ENVIADO: 'Enviado', ENTREGADO: 'Entregado' }[datos.estadoPedido]}
              </span>
            </dd>
            <dt>Fecha</dt>
            <dd>{fechaHora(pago ? pago.fecha : datos.fecha)}</dd>
            <dt>Pago</dt>
            <dd>
              {forma} · {pesos(datos.total)}
            </dd>
            <dt>Entrega</dt>
            <dd>{textoEntrega(datos)}</dd>
          </dl>
        </div>
        <p className="meta">
          {datos.metodoEntrega === 'RECOGER_EN_BOUTIQUE'
            ? 'Te avisaremos por correo cuando tu pedido esté listo para recoger.'
            : 'Te avisaremos por correo cuando tu pedido salga a entrega.'}
        </p>
        <div className="acciones">
          <Link className="enlace" to="/mis-pedidos">
            Ver mis pedidos
          </Link>
          <Link className="btn" to="/catalogo">
            Seguir comprando
          </Link>
        </div>
      </div>
      <Resumen datos={datos} tipo="pagado" />
    </div>
  );
}

// ---------- Tarjeta rechazada (2.2.5) ----------
function Rechazada({ datos, rechazada, cobrar, cambiarForma, mostrarAviso, limpiarAvisos }) {
  const [tarjeta, setTarjeta] = useState({ numero: '', vencimiento: '', cvv: '', titular: '' });
  const [procesando, setProcesando] = useState(false);

  function cambiar(campo, valor) {
    setTarjeta((t) => ({ ...t, [campo]: valor }));
  }

  async function pagarConOtraTarjeta(e) {
    e.preventDefault();
    limpiarAvisos();
    let token;
    try {
      token = tokenizarTarjeta(tarjeta);
    } catch (error) {
      mostrarAviso('error', 'Revisa los datos de la tarjeta.', error.message);
      return;
    }
    guardar('lb.pago', { formaPago: 'TARJETA', tokenTarjeta: token.tokenTarjeta, terminacion: token.terminacion });
    setProcesando(true);
    const listo = await cobrar(token.tokenTarjeta);
    if (!listo) setProcesando(false);
  }

  return (
    <div className="dos">
      <div>
        <div className="circulo error mediano">
          <Icono nombre="x" />
        </div>
        <h1>{rechazada ? 'Tu banco rechazó el pago' : 'Completa el pago de tu pedido'}</h1>
        <p className="sub">
          No se hizo ningún cargo. Tu pedido <span className="mono">{datos.numPedido}</span> está guardado; tienes hasta
          el <b>{fechaLimite(datos)}</b> para pagarlo.
        </p>

        <form noValidate onSubmit={pagarConOtraTarjeta}>
          <p className="rotulo titulo-bloque">Intenta con otra tarjeta</p>
          <div className="campo">
            <label htmlFor="numero">Número de tarjeta *</label>
            <input
              id="numero"
              className="mono"
              inputMode="numeric"
              autoComplete="cc-number"
              maxLength={19}
              placeholder="0000 0000 0000 0000"
              value={tarjeta.numero}
              onChange={(e) => cambiar('numero', e.target.value)}
            />
          </div>
          <div className="rejilla">
            <div className="campo">
              <label htmlFor="vencimiento">Vencimiento (MM/AA) *</label>
              <input
                id="vencimiento"
                className="mono"
                inputMode="numeric"
                autoComplete="cc-exp"
                maxLength={7}
                placeholder="MM / AA"
                value={tarjeta.vencimiento}
                onChange={(e) => cambiar('vencimiento', e.target.value)}
              />
            </div>
            <div className="campo">
              <label htmlFor="cvv">CVV *</label>
              <input
                id="cvv"
                className="mono"
                type="password"
                inputMode="numeric"
                autoComplete="cc-csc"
                maxLength={4}
                placeholder="•••"
                value={tarjeta.cvv}
                onChange={(e) => cambiar('cvv', e.target.value)}
              />
            </div>
          </div>
          <div className="campo">
            <label htmlFor="titular">Nombre del titular *</label>
            <input
              id="titular"
              autoComplete="cc-name"
              maxLength={80}
              placeholder="Como aparece en la tarjeta"
              value={tarjeta.titular}
              onChange={(e) => cambiar('titular', e.target.value)}
            />
          </div>

          <div className="acciones">
            <button type="button" className="enlace sub-r" onClick={() => cambiarForma('TRANSFERENCIA')}>
              Pagar con transferencia
            </button>
            <button type="submit" className="btn" disabled={procesando}>
              {procesando ? 'Procesando pago…' : `Reintentar pago · ${pesos(datos.total)}`}
            </button>
          </div>
        </form>
      </div>
      <Resumen datos={datos} tipo="pendiente" />
    </div>
  );
}

// ---------- Pasarela caida (2.2.7) ----------
function SinConexion({ datos, cobrar, cambiarForma, irARechazada }) {
  const [cambiando, setCambiando] = useState(false);
  const [forma, setForma] = useState('TRANSFERENCIA');
  const [procesando, setProcesando] = useState(false);
  const soloBoutique = datos.metodoEntrega !== 'RECOGER_EN_BOUTIQUE';

  async function reintentar() {
    const lbPago = leer('lb.pago');
    if (lbPago && lbPago.tokenTarjeta) {
      setProcesando(true);
      const listo = await cobrar(lbPago.tokenTarjeta);
      if (!listo) setProcesando(false);
    } else {
      irARechazada();
    }
  }

  function confirmarForma() {
    if (forma === 'TARJETA') {
      irARechazada();
      return;
    }
    cambiarForma(forma);
  }

  function opcion(valor, titulo, detalle, deshabilitada) {
    return (
      <label className="opcion">
        <input type="radio" name="forma" value={valor} checked={forma === valor} disabled={deshabilitada} onChange={() => setForma(valor)} />
        <span className="radio"></span>
        <span className="txt">
          <b>{titulo}</b>
          <small>{detalle}</small>
        </span>
      </label>
    );
  }

  return (
    <div className="centrada">
      <div className="circulo error">
        <Icono nombre="alerta" />
      </div>
      <h1>No pudimos procesar tu pago en este momento</h1>
      <p className="sub">
        El servicio de pagos no respondió. No se hizo ningún cargo y tu pedido <span className="mono">{datos.numPedido}</span>{' '}
        está guardado. Intenta de nuevo en unos minutos o elige otra forma de pago. Tienes hasta el {fechaLimite(datos)}.
      </p>
      <div className="botones">
        <button type="button" className="btn" onClick={reintentar} disabled={procesando}>
          {procesando ? 'Procesando pago…' : 'Reintentar pago'}
        </button>
        <button type="button" className="btn sec" onClick={() => setCambiando(true)}>
          Cambiar forma de pago
        </button>
      </div>

      {cambiando && (
        <div className="bloque izquierda">
          <p className="rotulo titulo-bloque">Elige cómo quieres pagar</p>
          {opcion('TARJETA', 'Otra tarjeta', 'Captura los datos de otra tarjeta')}
          {opcion('TRANSFERENCIA', 'Transferencia', 'Te damos la CLABE y subes tu comprobante')}
          {opcion(
            'CONTRA_ENTREGA',
            'Pagar en la boutique',
            soloBoutique ? 'Solo si recoges tu pedido en la boutique' : 'Con tarjeta o efectivo al recoger tu pedido',
            soloBoutique,
          )}
          <div className="acciones">
            <span></span>
            <button type="button" className="btn" onClick={confirmarForma}>
              Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- 06-D Transferencia ----------
function Transferencia({ datos, idPedido, recargar, mostrarAviso, limpiarAvisos, avisoDeError }) {
  const ins = datos.instrucciones;
  const [referencia, setReferencia] = useState('');
  const [errorReferencia, setErrorReferencia] = useState(false);
  const [archivo, setArchivo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const entrada = useRef(null);

  function elegirArchivo(elegido) {
    if (!elegido) return;
    limpiarAvisos();
    if (!TIPOS_COMPROBANTE[elegido.type]) {
      mostrarAviso('error', 'Ese archivo no sirve.', 'El comprobante debe ser una imagen (JPG, PNG o WEBP) o un PDF.');
      return;
    }
    if (elegido.size > MAXIMO_BYTES) {
      mostrarAviso('error', 'El archivo es muy grande.', 'El comprobante debe pesar máximo 5 MB.');
      return;
    }
    setArchivo(elegido);
  }

  async function enviarComprobante(e) {
    e.preventDefault();
    limpiarAvisos();
    const texto = referencia.trim();
    if (!texto) {
      setErrorReferencia(true);
      mostrarAviso('error', 'Falta el número de referencia.', 'Lo encuentras en el comprobante que te dio tu banco.');
      return;
    }
    if (!archivo) {
      mostrarAviso('error', 'Falta tu comprobante.', 'Sube una imagen o PDF de tu transferencia.');
      return;
    }

    const formulario = new FormData();
    formulario.append('numeroReferencia', texto);
    formulario.append('comprobante', archivo);
    setEnviando(true);
    try {
      await api('POST', `/pedidos/${idPedido}/pago/comprobante`, formulario);
    } catch (error) {
      setEnviando(false);
      avisoDeError(error);
      return;
    }
    await recargar();
  }

  return (
    <div className="dos">
      <div>
        <div className="circulo info mediano">
          <Icono nombre="banco" />
        </div>
        <h1>Tu pedido está confirmado</h1>
        <p className="sub">
          Haz la transferencia antes del <b>{fechaLimite(datos)}</b> o el pedido se cancelará.
        </p>

        <div className="caja lila">
          <dl className="datos">
            <dt>Banco</dt>
            <dd>{ins.banco || 'Banco de la boutique'}</dd>
            <dt>CLABE</dt>
            <dd className="mono">{ins.clabe || '—'}</dd>
            <dt>Beneficiaria</dt>
            <dd>Lili's Boutique</dd>
            <dt>Monto exacto</dt>
            <dd className="mono">{pesos(ins.monto)} MXN</dd>
            <dt>Concepto</dt>
            <dd className="mono">{ins.concepto}</dd>
          </dl>
        </div>

        <form noValidate onSubmit={enviarComprobante}>
          <p className="rotulo titulo-bloque bloque">Ya transferí</p>
          <div className={errorReferencia ? 'campo error' : 'campo'}>
            <label htmlFor="referencia">Número de referencia o clave de rastreo *</label>
            <input
              id="referencia"
              className="mono"
              maxLength={50}
              autoComplete="off"
              value={referencia}
              onChange={(e) => {
                setReferencia(e.target.value);
                setErrorReferencia(false);
              }}
            />
            {errorReferencia && <p className="ayuda">Escribe el número que te dio tu banco.</p>}
          </div>

          <input
            type="file"
            ref={entrada}
            className="oculto"
            id="archivo"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => elegirArchivo(e.target.files[0])}
          />
          {!archivo ? (
            <label
              className="subir"
              htmlFor="archivo"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                elegirArchivo(e.dataTransfer.files[0]);
              }}
            >
              <Icono nombre="subir" />
              <b>Sube tu comprobante</b>
              <span className="meta">Imagen o PDF, máximo 5 MB</span>
            </label>
          ) : (
            <div className="archivo">
              <span className="ext">{TIPOS_COMPROBANTE[archivo.type]}</span>
              <span>{archivo.name}</span>
              <button type="button" className="enlace sub-r" onClick={() => entrada.current.click()}>
                Cambiar
              </button>
            </div>
          )}

          <div className="acciones">
            <Link className="enlace sub-r" to="/mis-pedidos">
              Lo subo después desde Mis pedidos
            </Link>
            <button type="submit" className="btn" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Enviar comprobante'}
            </button>
          </div>
        </form>
      </div>
      <Resumen datos={datos} tipo="transferencia" />
    </div>
  );
}

// ---------- Comprobante enviado ----------
function Comprobante({ datos }) {
  const pago = datos.pago;
  const extension = pago.comprobanteURL.slice(pago.comprobanteURL.lastIndexOf('.'));
  return (
    <div className="centrada">
      <div className="circulo ok">
        <Icono nombre="check" />
      </div>
      <h1>Recibimos tu comprobante</h1>
      <p className="sub">
        La boutique lo revisará y te avisaremos por correo a {datos.correoClienta} cuando tu pago quede aprobado.
      </p>
      <div className="caja">
        <dl className="datos">
          <dt>Pedido</dt>
          <dd className="mono">{datos.numPedido}</dd>
          <dt>Estado del pago</dt>
          <dd>
            <span className="estado revision">En revisión</span>
          </dd>
          <dt>Referencia</dt>
          <dd className="mono">{pago.numeroReferencia || '—'}</dd>
          <dt>Comprobante</dt>
          <dd>
            <a target="_blank" rel="noopener noreferrer" href={urlArchivo(pago.comprobanteURL)}>
              comprobante-{datos.numPedido}
              {extension}
            </a>
          </dd>
        </dl>
      </div>
      <div className="botones">
        <Link className="btn sec" to="/mis-pedidos">
          Ver mis pedidos
        </Link>
      </div>
    </div>
  );
}

// ---------- Folio de contra entrega ----------
function Folio({ datos }) {
  const prenda = piezas(datos) === 1 ? 'la prenda regresa' : 'las prendas regresan';
  return (
    <div className="centrada">
      <div className="circulo info">
        <Icono nombre="tienda" />
      </div>
      <h1>Tu pedido está apartado en la boutique</h1>
      <p className="sub">Presenta este folio al recoger tu pedido y paga con tarjeta o efectivo.</p>
      <div className="caja lila centro">
        <p className="rotulo">Folio de pago</p>
        <p className="folio">{datos.pago.folio}</p>
        <p className="meta">
          Pedido {datos.numPedido} · Total {pesos(datos.total)}
        </p>
      </div>
      <div className="aviso alerta">
        <Icono nombre="reloj" />
        <div>
          <b>Recógelo antes del {fechaLimite(datos)}.</b>
          <p>Si no pasas por él, el pedido se cancela y {prenda} al inventario.</p>
        </div>
      </div>
      <div className="botones">
        <Link className="btn sec" to="/mis-pedidos">
          Ver mis pedidos
        </Link>
      </div>
    </div>
  );
}

// ---------- Cancelado ----------
function Cancelado({ datos }) {
  const pago = datos.pago;
  let forma = '—';
  if (pago && pago.metodo === 'TRANSFERENCIA') {
    forma = pago.comprobanteURL ? 'Transferencia' : 'Transferencia (sin comprobante)';
  } else if (pago && pago.metodo === 'TARJETA') {
    forma = 'Tarjeta';
  } else if (pago && pago.metodo === 'CONTRA_ENTREGA') {
    forma = `Pago en boutique · ${pago.folio}`;
  }

  return (
    <div className="dos">
      <div>
        <div className="circulo error mediano">
          <Icono nombre="x" />
        </div>
        <h1>Tu pedido se canceló</h1>
        <p className="sub">
          No recibimos el pago antes de la fecha límite, así que liberamos las prendas. Te lo avisamos por correo a{' '}
          {datos.correoClienta}.
        </p>
        <div className="caja">
          <dl className="datos">
            <dt>Pedido</dt>
            <dd className="mono">{datos.numPedido}</dd>
            <dt>Estado</dt>
            <dd>
              <span className="estado cancelado">Cancelado</span>
            </dd>
            <dt>Fecha del pedido</dt>
            <dd>{fechaHora(datos.fecha)}</dd>
            <dt>Fecha límite de pago</dt>
            <dd>{datos.fechaLimitePago ? fechaHora(datos.fechaLimitePago) : '—'}</dd>
            <dt>Forma de pago</dt>
            <dd>{forma}</dd>
          </dl>
        </div>
        <div className="acciones">
          <Link className="enlace" to="/mis-pedidos">
            Ver mis pedidos
          </Link>
          <Link className="btn" to="/catalogo">
            Volver a la colección
          </Link>
        </div>
      </div>
      <Resumen datos={datos} tipo="cancelado" />
    </div>
  );
}

// ---------- Pagina ----------
export default function EstadoPedido() {
  useTitulo("Tu pedido · Lili's Boutique");
  const idPedido = Number(useParams().idPedido);
  const [params, setParams] = useSearchParams();
  const resultado = params.get('resultado');
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  // Para mostrar el formulario de tarjeta aunque el resultado diga otra cosa.
  const [forzada, setForzada] = useState(null);

  const cargar = useCallback(async () => {
    if (!idPedido) {
      mostrarAviso('error', 'No sabemos qué pedido mostrar.', 'Abre tu pedido desde Mis pedidos.');
      setCargando(false);
      return;
    }
    let leidos;
    try {
      leidos = await api('GET', `/pedidos/${idPedido}/pago`);
    } catch (error) {
      setCargando(false);
      avisoDeError(error);
      return;
    }
    setCargando(false);
    setForzada(null);
    setDatos(leidos);
    window.scrollTo(0, 0);
  }, [idPedido, mostrarAviso, avisoDeError]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function cambiarResultado(nuevo) {
    setParams(nuevo ? { resultado: nuevo } : {}, { replace: true });
  }

  // Cobra con el token. Regresa true si ya se mostro otra pantalla.
  async function cobrar(tokenTarjeta) {
    let nuevo = null;
    try {
      await api('POST', `/pedidos/${idPedido}/pago/tarjeta`, { tokenTarjeta });
    } catch (error) {
      if (error.error === 'PagoRechazadoError') {
        nuevo = 'rechazada';
      } else if (error.error === 'PasarelaNoDisponibleError') {
        nuevo = 'sin_conexion';
      } else {
        avisoDeError(error);
        return false;
      }
    }
    limpiarAvisos();
    cambiarResultado(nuevo);
    await cargar();
    if (nuevo === 'rechazada') {
      mostrarAviso('error', 'Tu banco volvió a rechazar el pago.', 'Prueba con otra tarjeta o paga con transferencia.');
    }
    return nuevo !== 'rechazada';
  }

  async function cambiarForma(formaPago) {
    limpiarAvisos();
    try {
      await api('PUT', `/pedidos/${idPedido}/pago/forma`, { formaPago });
    } catch (error) {
      avisoDeError(error);
      return;
    }
    borrar('lb.pago');
    cambiarResultado(null);
    await cargar();
  }

  function irARechazada() {
    cambiarResultado(null);
    setForzada('rechazada');
    window.scrollTo(0, 0);
  }

  const estado = datos ? forzada || elegirEstado(datos, resultado) : null;
  const comunes = { datos, mostrarAviso, limpiarAvisos, avisoDeError };

  return (
    <PaginaClienta>
      <Avisos aviso={aviso} />
      {cargando && <p className="meta">Cargando tu pedido…</p>}
      <div>
        {estado === 'pagado' && <Pagado datos={datos} />}
        {estado === 'rechazada' && (
          <Rechazada {...comunes} rechazada={resultado === 'rechazada'} cobrar={cobrar} cambiarForma={cambiarForma} />
        )}
        {estado === 'sin-conexion' && (
          <SinConexion datos={datos} cobrar={cobrar} cambiarForma={cambiarForma} irARechazada={irARechazada} />
        )}
        {estado === 'transferencia' && <Transferencia {...comunes} idPedido={idPedido} recargar={cargar} />}
        {estado === 'comprobante' && <Comprobante datos={datos} />}
        {estado === 'folio' && <Folio datos={datos} />}
        {estado === 'cancelado' && <Cancelado datos={datos} />}
      </div>
    </PaginaClienta>
  );
}
