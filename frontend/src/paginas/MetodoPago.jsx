// Paso 03: Metodo de pago. La tarjeta se vuelve token aqui (lib/tarjeta.js);
// el cobro se hace hasta confirmar el pedido.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { guardar, leer } from '../lib/almacen.js';
import { pesos } from '../lib/formatos.js';
import { luhnValido, tokenizarTarjeta } from '../lib/tarjeta.js';
import { Avisos, Icono, PesosGrande, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { MiniPrendas } from '../componentes/MiniPrendas.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';
import './pago.css';

function marcaDe(numero) {
  if (/^4/.test(numero)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(numero)) return 'mc';
  if (/^3[47]/.test(numero)) return 'amex';
  return '';
}

export default function MetodoPago() {
  useTitulo("Método de pago - Lili's Boutique");
  const navegar = useNavigate();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [entrega] = useState(() => leer('lb.entrega'));
  const [carrito, setCarrito] = useState(null);
  const [formaPago, setFormaPago] = useState('TARJETA');
  const [tarjeta, setTarjeta] = useState({ num: '', mes: '', anio: '', cvv: '', nombre: '' });
  const [errores, setErrores] = useState({});
  const mesRef = useRef(null);
  const anioRef = useRef(null);

  useEffect(() => {
    if (!entrega) {
      navegar('/entrega');
      return;
    }
    let vigente = true;
    api('GET', '/carrito')
      .catch((error) => {
        if (vigente) avisoDeError(error);
        return null;
      })
      .then((bolsa) => {
        if (!vigente) return;
        if (!bolsa || bolsa.detalles.length === 0) {
          navegar('/bolsa');
          return;
        }
        setCarrito(bolsa);
      });
    return () => {
      vigente = false;
    };
  }, [entrega, navegar, avisoDeError]);

  if (!entrega) {
    return null;
  }

  const sinContraEntrega = entrega.metodoEntrega === 'DOMICILIO';

  function cambiar(campo, valor) {
    setTarjeta((t) => ({ ...t, [campo]: valor }));
  }

  function cambiarNumero(valor) {
    const v = valor.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim();
    cambiar('num', v.substring(0, 19));
  }

  function cambiarMes(valor) {
    let v = valor.replace(/\D/g, '');
    if (v.length === 2 && parseInt(v, 10) > 12) v = '12';
    if (v.length === 2 && v === '00') v = '01';
    cambiar('mes', v);
    if (v.length === 2) anioRef.current.focus();
  }

  function continuarAConfirmacion() {
    limpiarAvisos();
    let tokenTarjeta = null;
    let terminacion = null;

    if (formaPago === 'TARJETA') {
      const num = tarjeta.num.replace(/\s/g, '');
      const nuevos = {
        tarjeta: num.length < 13 || !luhnValido(num),
        exp: tarjeta.mes.length < 2 || tarjeta.anio.length < 2,
        cvv: tarjeta.cvv.length < 3,
        nombre: !tarjeta.nombre.trim(),
      };
      setErrores(nuevos);
      if (Object.values(nuevos).some(Boolean)) {
        mostrarAviso('error', 'Por favor revisa los datos de tu tarjeta.');
        return;
      }
      try {
        const token = tokenizarTarjeta({
          numero: num,
          vencimiento: `${tarjeta.mes}/${tarjeta.anio}`,
          cvv: tarjeta.cvv,
          titular: tarjeta.nombre,
        });
        tokenTarjeta = token.tokenTarjeta;
        terminacion = token.terminacion;
      } catch (error) {
        mostrarAviso('error', 'Revisa los datos de tu tarjeta.', error.message);
        return;
      }
    }

    guardar('lb.pago', { formaPago, tokenTarjeta, terminacion });
    navegar('/confirmacion');
  }

  const marca = marcaDe(tarjeta.num.replace(/\s/g, ''));
  const costoEnvio = entrega.costoEnvio || 0;
  const totalPrendas = carrito ? carrito.detalles.reduce((acc, p) => acc + p.cantidad, 0) : 0;

  function opcion(valor, id, titulo, detalle, extra, deshabilitada) {
    const clases = ['opcion'];
    if (formaPago === valor) clases.push('sel');
    if (deshabilitada) clases.push('deshabilitado');
    return (
      <label className={clases.join(' ')} id={id}>
        <input
          type="radio"
          name="formaPago"
          value={valor}
          className="oculto"
          checked={formaPago === valor}
          disabled={deshabilitada}
          onChange={() => setFormaPago(valor)}
        />
        <span className="radio"></span>
        <span className="txt">
          <b>{titulo}</b>
          <small>{detalle}</small>
        </span>
        {extra}
      </label>
    );
  }

  return (
    <PaginaClienta paso={3} clase="pagina-pago" alVencerReserva={() => navegar('/bolsa?reserva=vencida')}>
      <Avisos aviso={aviso} />

      <div className="dos">
        <div>
          <h1>Método de Pago</h1>
          <p className="sub">Tu pedido se confirma en el siguiente paso; el cobro se hace después de confirmar.</p>
          <p className="rotulo" style={{ marginBottom: 12 }}>
            Selecciona una opción
          </p>

          {opcion(
            'TARJETA',
            'opcion-tarjeta',
            'Tarjeta de crédito o débito',
            'Visa, Mastercard, American Express',
            <span className="der-op">
              <span className={marca === 'visa' ? 'marca activa' : 'marca'}>VISA</span>{' '}
              <span className={marca === 'mc' ? 'marca activa' : 'marca'}>MC</span>{' '}
              <span className={marca === 'amex' ? 'marca activa' : 'marca'}>AMEX</span>
            </span>,
          )}
          {opcion(
            'TRANSFERENCIA',
            'opcion-transferencia',
            'Transferencia bancaria (SPEI)',
            'Datos de la cuenta de Ana Lilia y subida de comprobante',
          )}
          {opcion(
            'CONTRA_ENTREGA',
            'opcion-contra-entrega',
            'Pago contra entrega en boutique',
            'Solo disponible si recoges tu pedido en la boutique',
            null,
            sinContraEntrega,
          )}

          <div className="bloque">
            {formaPago === 'TARJETA' && (
              <div>
                <div className="campo">
                  <label htmlFor="tarjeta-num">Número de tarjeta *</label>
                  <input
                    type="text"
                    id="tarjeta-num"
                    className="campo-input mono"
                    placeholder="4242 4242 4242 4242"
                    maxLength={19}
                    value={tarjeta.num}
                    onChange={(e) => cambiarNumero(e.target.value)}
                  />
                  {errores.tarjeta && <p className="ayuda">Número de tarjeta inválido.</p>}
                </div>

                <div className="rejilla">
                  <div className="campo">
                    <label>Vencimiento (MM/AA) *</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        type="text"
                        ref={mesRef}
                        className="campo-input mono"
                        placeholder="MM"
                        maxLength={2}
                        style={{ textAlign: 'center', width: 65 }}
                        value={tarjeta.mes}
                        onChange={(e) => cambiarMes(e.target.value)}
                      />
                      <span style={{ fontWeight: 'bold', fontSize: 16, color: 'var(--gris, #666)' }}>/</span>
                      <input
                        type="text"
                        ref={anioRef}
                        className="campo-input mono"
                        placeholder="AA"
                        maxLength={2}
                        style={{ textAlign: 'center', width: 65 }}
                        value={tarjeta.anio}
                        onChange={(e) => cambiar('anio', e.target.value.replace(/\D/g, '').substring(0, 2))}
                        onKeyDown={(e) => {
                          if (e.key === 'Backspace' && tarjeta.anio === '') mesRef.current.focus();
                        }}
                      />
                    </div>
                    {errores.exp && <p className="ayuda">Fecha inválida.</p>}
                  </div>

                  <div className="campo">
                    <label htmlFor="tarjeta-cvv">CVV *</label>
                    <input
                      type="password"
                      id="tarjeta-cvv"
                      className="campo-input mono"
                      placeholder="•••"
                      maxLength={4}
                      value={tarjeta.cvv}
                      onChange={(e) => cambiar('cvv', e.target.value.replace(/\D/g, '').substring(0, 4))}
                    />
                    {errores.cvv && <p className="ayuda">Código inválido.</p>}
                  </div>
                </div>

                <div className="campo">
                  <label htmlFor="tarjeta-nombre">Nombre del titular *</label>
                  <input
                    type="text"
                    id="tarjeta-nombre"
                    className="campo-input"
                    placeholder="MARÍA LÓPEZ"
                    style={{ textTransform: 'uppercase' }}
                    value={tarjeta.nombre}
                    onChange={(e) => cambiar('nombre', e.target.value)}
                  />
                  {errores.nombre && <p className="ayuda">Ingresa el nombre impreso en la tarjeta.</p>}
                </div>

                <p className="meta" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 16 }}>
                  <Icono nombre="candado" /> Los datos de tu tarjeta los procesa directamente la pasarela de pago segura.
                  Lili's Boutique no los guarda.
                </p>
              </div>
            )}

            {/* Transferencia SPEI: los datos y el comprobante van despues de confirmar */}
            {formaPago === 'TRANSFERENCIA' && (
              <div className="caja lila">
                <b style={{ display: 'block', marginBottom: 6, fontSize: 15 }}>Transferencia bancaria</b>
                <p className="sub" style={{ marginBottom: 0 }}>
                  Al confirmar te damos la CLABE, el banco y tu folio para ponerlo como concepto. El comprobante lo subes
                  desde el estado de tu pedido; tienes 48 horas para pagar.
                </p>
              </div>
            )}

            {formaPago === 'CONTRA_ENTREGA' && (
              <div className="caja lila">
                <b style={{ display: 'block', marginBottom: 6, fontSize: 15 }}>Pago en la boutique</b>
                <p className="sub" style={{ marginBottom: 0 }}>
                  Al confirmar te damos un folio para pagar en caja cuando recojas tu pedido en el centro de Cd. Obregón.
                  Tienes 48 horas para pasar por él.
                </p>
              </div>
            )}
          </div>

          <div className="acciones">
            <Link to="/entrega" className="enlace">
              <Icono nombre="atras" /> Volver a entrega
            </Link>
            <button type="button" className="btn" onClick={continuarAConfirmacion} disabled={!carrito}>
              Continuar a confirmación <Icono nombre="flecha" />
            </button>
          </div>
        </div>

        <aside className="lado">
          <div className="cabeza">
            <h2>Resumen de Compra</h2>
            <span className="rotulo">{carrito ? `${totalPrendas} PRENDA${totalPrendas === 1 ? '' : 'S'}` : '...'}</span>
          </div>
          <div>{carrito && <MiniPrendas prendas={carrito.detalles} />}</div>
          <div style={{ paddingTop: 16 }}>
            <div className="fila">
              <span>Subtotal</span>
              <span className="mono">{pesos(carrito ? carrito.subtotal : 0)}</span>
            </div>
            <div className="fila">
              <span>Envío ({entrega.textoDireccion || 'Entrega'})</span>
              <span className="mono">{costoEnvio > 0 ? pesos(costoEnvio) : 'Gratis'}</span>
            </div>
          </div>
          <div className="total">
            <strong>TOTAL</strong>
            <span>
              <PesosGrande n={(carrito ? carrito.subtotal : 0) + costoEnvio} />
            </span>
          </div>
        </aside>
      </div>
    </PaginaClienta>
  );
}
