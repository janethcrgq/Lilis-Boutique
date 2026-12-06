// Paso 04: Confirmacion del pedido. Lee lb.entrega y lb.pago, muestra el resumen
// y confirma con POST /pedidos/confirmar. Con tarjeta cobra en seguida.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { borrar, leer } from '../lib/almacen.js';
import { pesos } from '../lib/formatos.js';
import { Avisos, Icono, PesosGrande, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { MiniPrendas } from '../componentes/MiniPrendas.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';
import './pago.css';

const TEXTOS_PAGO = {
  TARJETA: {
    detalle: 'El cobro se procesa al confirmar el pedido.',
    boton: 'Confirmar pedido y pagar',
    nota: 'Si el pago no se completa, tu pedido queda guardado y tienes 48 horas para pagar.',
  },
  TRANSFERENCIA: {
    titulo: 'Transferencia bancaria (SPEI)',
    detalle: 'Al confirmar te damos los datos para transferir; el comprobante lo subes desde tu pedido.',
    boton: 'Confirmar pedido',
    nota: 'Tienes 48 horas para transferir. La dueña revisa tu comprobante y te avisamos por correo.',
  },
  CONTRA_ENTREGA: {
    titulo: 'Pago en la boutique',
    detalle: 'Al confirmar te damos un folio para pagar en caja al recoger.',
    boton: 'Confirmar pedido',
    nota: 'Tienes 48 horas para pasar a la boutique a pagar y recoger tus prendas.',
  },
};

export default function Confirmacion() {
  useTitulo("04 Confirmación del pedido - Lili's Boutique");
  const navegar = useNavigate();
  const { aviso, avisoDeError, limpiarAvisos } = useAvisos();
  const [entrega] = useState(() => leer('lb.entrega'));
  const [pago] = useState(() => leer('lb.pago'));
  const [carrito, setCarrito] = useState(null);
  const [vencida, setVencida] = useState(false);
  const [enviando, setEnviando] = useState('');

  useEffect(() => {
    if (!entrega) {
      navegar('/entrega');
      return;
    }
    if (!pago) {
      navegar('/pago');
      return;
    }
    let vigente = true;
    api('GET', '/carrito').then(
      (bolsa) => {
        if (!vigente) return;
        if (!bolsa || bolsa.detalles.length === 0) {
          navegar('/bolsa');
          return;
        }
        setCarrito(bolsa);
      },
      (error) => vigente && avisoDeError(error),
    );
    return () => {
      vigente = false;
    };
  }, [entrega, pago, navegar, avisoDeError]);

  if (!entrega || !pago) {
    return null;
  }

  async function enviarPedidoFinal() {
    if (enviando) return;
    limpiarAvisos();
    setEnviando('Procesando pedido...');

    // Pasos 17-18: el pedido pasa a PENDIENTE_DE_PAGO con su folio.
    const datos = { metodoEntrega: entrega.metodoEntrega, formaPago: pago.formaPago };
    if (entrega.metodoEntrega === 'DOMICILIO') {
      datos.idDireccion = entrega.idDireccion;
    }

    let idPedido;
    try {
      const resultado = await api('POST', '/pedidos/confirmar', datos);
      idPedido = resultado.pedido.idPedido;
    } catch (error) {
      setEnviando('');
      if (error.error === 'ReservaVencidaError') {
        setVencida(true);
        return;
      }
      avisoDeError(error);
      return;
    }

    // Pasos 19-21: con tarjeta se cobra en seguida.
    let resultadoPago = '';
    if (pago.formaPago === 'TARJETA') {
      setEnviando('Procesando pago...');
      try {
        await api('POST', `/pedidos/${idPedido}/pago/tarjeta`, { tokenTarjeta: pago.tokenTarjeta });
      } catch (error) {
        if (error.error === 'PagoRechazadoError') {
          resultadoPago = 'rechazada'; // 2.2.5
        } else if (error.error === 'PasarelaNoDisponibleError') {
          resultadoPago = 'sin_conexion'; // 2.2.7
        }
      }
    }

    // lb.pago se queda para que el estado del pedido muestre la terminacion de la tarjeta.
    borrar('lb.entrega');
    borrar('lb.reserva');
    navegar(`/pedidos/${idPedido}${resultadoPago ? `?resultado=${resultadoPago}` : ''}`);
  }

  const textos = TEXTOS_PAGO[pago.formaPago];
  const totalPrendas = carrito ? carrito.detalles.reduce((acc, p) => acc + p.cantidad, 0) : 0;
  const subtotal = carrito ? carrito.subtotal : 0;
  const costoEnvio = entrega.costoEnvio || 0;

  return (
    <PaginaClienta paso={4} clase="pagina-confirmacion" alVencerReserva={() => setVencida(true)}>
      <Avisos aviso={aviso} />

      {!vencida && (
        <div className="dos">
          <div>
            <h1>Resumen del Pedido</h1>
            <p className="sub">Revisa los detalles antes de confirmar tu compra.</p>

            <div className="cabeza">
              <h2>Prendas</h2>
              <span className="rotulo">{carrito ? `${totalPrendas} PRENDA${totalPrendas === 1 ? '' : 'S'}` : '...'}</span>
            </div>
            <div>{carrito && <MiniPrendas prendas={carrito.detalles} />}</div>

            <div className="rejilla" style={{ marginTop: 32, gap: '0 40px' }}>
              <div>
                <div className="cabeza" style={{ border: 0, paddingBottom: 8 }}>
                  <span className="rotulo">Entrega</span>
                  <Link to="/entrega" className="enlace sub-r">
                    Modificar
                  </Link>
                </div>
                <p style={{ color: 'var(--tinta, #121212)', fontWeight: 500, marginBottom: 4 }}>
                  {entrega.metodoEntrega === 'DOMICILIO' ? 'Envío a domicilio' : 'Recoger en boutique'}
                </p>
                <p className="meta">
                  {entrega.metodoEntrega === 'DOMICILIO'
                    ? `${entrega.textoDireccion || ''} · Cd. Obregón, Sonora`
                    : 'Centro de Cd. Obregón. Te avisamos por correo cuando tu pedido esté listo.'}
                </p>
              </div>

              <div style={{ borderLeft: '1px solid var(--linea, #E7E7E7)', paddingLeft: 40 }}>
                <div className="cabeza" style={{ border: 0, paddingBottom: 8 }}>
                  <span className="rotulo">Forma de pago</span>
                  <Link to="/pago" className="enlace sub-r">
                    Modificar
                  </Link>
                </div>
                <p
                  style={{
                    color: 'var(--tinta, #121212)',
                    fontWeight: 500,
                    display: 'flex',
                    gap: 8,
                    alignItems: 'center',
                    marginBottom: 4,
                  }}
                >
                  {pago.formaPago === 'TARJETA' ? (
                    <>
                      <span className="marca">TARJETA</span> Tarjeta terminación {pago.terminacion}
                    </>
                  ) : (
                    textos.titulo
                  )}
                </p>
                <p className="meta">{textos.detalle}</p>
              </div>
            </div>

            <div className="acciones">
              <Link to="/pago" className="enlace">
                <Icono nombre="atras" /> Volver al paso anterior
              </Link>
              <span></span>
            </div>
          </div>

          <aside className="lado">
            <div className="cabeza">
              <h2>Cálculo de Compra</h2>
            </div>
            <div style={{ paddingTop: 12 }}>
              <div className="fila">
                <span>Subtotal ({`${totalPrendas} prenda${totalPrendas === 1 ? '' : 's'}`})</span>
                <span className="mono">{pesos(subtotal)}</span>
              </div>
              <div className="fila">
                <span>Envío ({entrega.metodoEntrega === 'DOMICILIO' ? 'a domicilio' : 'recoger'})</span>
                <span className="mono">{costoEnvio > 0 ? pesos(costoEnvio) : 'Gratis'}</span>
              </div>
              <div className="fila">
                <span className="meta">Precios con IVA incluido</span>
              </div>
            </div>
            <div className="total">
              <strong>TOTAL</strong>
              <span>
                <PesosGrande n={subtotal + costoEnvio} />
              </span>
            </div>

            <div className="pila">
              <button
                type="button"
                className={enviando ? 'btn cargando' : 'btn'}
                onClick={enviarPedidoFinal}
                disabled={!carrito}
              >
                <span>{enviando || textos.boton}</span>
                <Icono nombre="flecha" />
              </button>
              <p className="meta centro">{textos.nota}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Reserva vencida (05-C) */}
      {vencida && (
        <div className="vacio-box" style={{ maxWidth: 600 }}>
          <div className="circulo error" style={{ margin: '0 0 8px' }}>
            <Icono nombre="x" />
          </div>
          <h1>Se terminó tu tiempo de apartado</h1>
          <p className="meta">
            Pasaron más de 15 minutos y liberamos tus prendas para otras clientas. No se hizo ningún cargo. Tu bolsa se
            conserva: vuelve a ella para apartar las prendas otra vez.
          </p>
          <Link to="/bolsa" className="btn" style={{ width: 300, marginTop: 12 }}>
            Volver a mi bolsa
          </Link>
        </div>
      )}
    </PaginaClienta>
  );
}
