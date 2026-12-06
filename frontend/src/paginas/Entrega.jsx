// Pantalla 02 · Entrega (pasos 7-12 del CU Realizar Pedido, flujos 2.2.2 y 2.2.8).
// La clienta elige envio a domicilio (direccion guardada o nueva) o recoger en boutique.
// Al continuar se guarda lb.entrega y se pasa a Metodo de pago.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { guardar, leer } from '../lib/almacen.js';
import { pesos, prendas, talla } from '../lib/formatos.js';
import { CAMPOS_DIRECCION, validarDireccion } from '../lib/direccion.js';
import { Avisos, Foto, Icono, PesosGrande, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';

function textoDireccion(d) {
  return `${d.calle} ${d.numeroCasa}, Col. ${d.colonia}`;
}

function entregaA(direccion) {
  return {
    metodoEntrega: 'DOMICILIO',
    idDireccion: direccion.idDireccion,
    costoEnvio: direccion.zona.costoEnvio,
    textoDireccion: textoDireccion(direccion),
  };
}

const SIN_ERRORES = { calle: '', numero: '', colonia: '', zona: '' };

export default function Entrega() {
  useTitulo("Entrega · Lili's Boutique");
  const navegar = useNavigate();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();

  // Si regreso desde Pago, se marca lo que ya habia elegido.
  const [anterior] = useState(() => leer('lb.entrega'));
  const [metodo, setMetodo] = useState(anterior ? anterior.metodoEntrega : 'DOMICILIO');
  const [idDireccion, setIdDireccion] = useState(anterior ? anterior.idDireccion : null);
  const [direcciones, setDirecciones] = useState([]);
  const [zonas, setZonas] = useState([]);
  const [nueva, setNueva] = useState(false); // true si esta capturando una direccion nueva
  const [carrito, setCarrito] = useState(null);
  const [errorBolsa, setErrorBolsa] = useState(false);
  const [valores, setValores] = useState({ calle: '', numero: '', colonia: '', zona: '', referencias: '' });
  const [errores, setErrores] = useState(SIN_ERRORES);
  const [enviando, setEnviando] = useState(false);
  const campos = useRef({});

  useEffect(() => {
    let vigente = true;
    async function iniciar() {
      let zonasLeidas;
      let guardadas;
      try {
        zonasLeidas = await api('GET', '/zonas');
        guardadas = await api('GET', '/direcciones');
      } catch (error) {
        if (vigente) avisoDeError(error);
        return;
      }
      if (!vigente) return;
      setZonas(zonasLeidas);
      setDirecciones(guardadas);
      // Sin direccion elegida se marca la primera; sin direcciones se pide una nueva.
      setIdDireccion((id) => (guardadas.some((d) => d.idDireccion === id) || guardadas.length === 0 ? id : guardadas[0].idDireccion));
      setNueva(guardadas.length === 0);

      let bolsa;
      try {
        bolsa = await api('GET', '/carrito');
      } catch {
        if (vigente) setErrorBolsa(true);
        return;
      }
      if (!vigente) return;
      // No se puede elegir entrega con la bolsa vacia.
      if (!bolsa || bolsa.detalles.length === 0) {
        navegar('/bolsa');
        return;
      }
      setCarrito(bolsa);
    }
    iniciar();
    return () => {
      vigente = false;
    };
  }, [avisoDeError, navegar]);

  const fuera = valores.zona === 'fuera';
  const domicilio = metodo === 'DOMICILIO';
  const hayGuardadas = direcciones.length > 0;
  const direccion = direcciones.find((d) => d.idDireccion === idDireccion);

  // Zona que aplica segun lo elegido, o undefined si todavia no hay.
  let zona;
  if (nueva) {
    zona = zonas.find((z) => z.idZona === Number(valores.zona));
  } else if (direccion) {
    zona = direccion.zona;
  }
  const envio = domicilio && zona ? zona.costoEnvio : 0;

  function cambiarMetodo(valor) {
    setMetodo(valor);
    limpiarAvisos();
  }

  function usarDireccionNueva(siNueva) {
    setNueva(siNueva);
    limpiarAvisos();
    if (siNueva) {
      setTimeout(() => campos.current.calle?.focus());
    }
  }

  function cambiarCampo(id, valor) {
    setValores((v) => ({ ...v, [id]: valor }));
    if (CAMPOS_DIRECCION.includes(id) && valor.trim() && valor !== 'fuera') {
      setErrores((e) => ({ ...e, [id]: '' }));
    }
    // 2.2.8: la colonia no esta en ninguna zona de envio.
    if (id === 'zona') {
      if (valor === 'fuera') {
        mostrarAviso(
          'error',
          'No entregamos en esa dirección.',
          'Por ahora solo hacemos envíos a las zonas Centro, Norte y Sur de Cd. Obregón. Puedes usar otra dirección o recoger tu pedido en la boutique sin costo.',
        );
      } else {
        limpiarAvisos();
      }
    }
  }

  function irAPago(entrega) {
    guardar('lb.entrega', entrega);
    navegar('/pago');
  }

  async function continuar() {
    limpiarAvisos();

    // 2.2.2: recoger en boutique no lleva direccion ni costo; no se registra Envio.
    if (metodo === 'RECOGER_EN_BOUTIQUE') {
      irAPago({ metodoEntrega: 'RECOGER_EN_BOUTIQUE', idDireccion: null, costoEnvio: 0, textoDireccion: 'Recoger en boutique' });
      return;
    }

    // Direccion guardada.
    if (!nueva) {
      if (!direccion) {
        mostrarAviso('error', 'Elige una dirección de entrega.');
        return;
      }
      irAPago(entregaA(direccion));
      return;
    }

    // Direccion nueva: primero se guarda en el backend.
    const revision = validarDireccion(valores, zonas);
    setErrores(revision.errores);
    if (!revision.datos) {
      mostrarAviso('error', 'Revisa los campos marcados de la dirección.');
      campos.current[revision.primero]?.focus();
      return;
    }
    setEnviando(true);
    try {
      const guardada = await api('POST', '/direcciones', revision.datos);
      irAPago(entregaA(guardada));
    } catch (error) {
      avisoDeError(error);
      setEnviando(false);
    }
  }

  // Campo de texto con su mensaje de error (BUG-02).
  function campoTexto(id, etiqueta, props) {
    return (
      <div className={errores[id] ? 'campo error' : 'campo'}>
        <label htmlFor={id}>{etiqueta}</label>
        <input
          id={id}
          ref={(el) => (campos.current[id] = el)}
          value={valores[id]}
          onChange={(e) => cambiarCampo(id, e.target.value)}
          required
          aria-describedby={`error-${id}`}
          aria-invalid={String(Boolean(errores[id]))}
          {...props}
        />
        <p className="nota-error" id={`error-${id}`} aria-live="polite">
          {errores[id]}
        </p>
      </div>
    );
  }

  const botonNueva = domicilio && nueva;
  const piezas = carrito ? carrito.detalles.reduce((s, d) => s + d.cantidad, 0) : 0;

  return (
    <PaginaClienta paso={2} alVencerReserva={() => navegar('/bolsa?reserva=vencida')}>
      <div className="dos">
        <div>
          <h1>Entrega</h1>
          <p className="sub">Solo entregamos dentro de Cd. Obregón. También puedes recoger tu pedido en la boutique.</p>
          <Avisos aviso={aviso} />

          <p className="rotulo titulo-bloque">Método de entrega</p>
          <label className="opcion">
            <input type="radio" name="metodo" value="DOMICILIO" checked={domicilio} onChange={() => cambiarMetodo('DOMICILIO')} />
            <span className="radio"></span>
            <span className="txt">
              <b>Envío a domicilio</b>
              <small>Lo lleva nuestra repartidora a tu dirección</small>
            </span>
            <span className="der-op">Según zona</span>
          </label>
          <label className="opcion">
            <input
              type="radio"
              name="metodo"
              value="RECOGER_EN_BOUTIQUE"
              checked={!domicilio}
              onChange={() => cambiarMetodo('RECOGER_EN_BOUTIQUE')}
            />
            <span className="radio"></span>
            <span className="txt">
              <b>Recoger en boutique</b>
              <small>Centro de Cd. Obregón · te avisamos cuando esté listo</small>
            </span>
            <span className="der-op">GRATIS</span>
          </label>

          {domicilio && (
            <section>
              {hayGuardadas && !nueva && (
                <div className="bloque">
                  <p className="rotulo titulo-bloque">Dirección de entrega</p>
                  <div>
                    {direcciones.map((d) => (
                      <label className="opcion" key={d.idDireccion}>
                        <input
                          type="radio"
                          name="direccion"
                          value={d.idDireccion}
                          checked={d.idDireccion === idDireccion}
                          onChange={() => setIdDireccion(d.idDireccion)}
                        />
                        <span className="radio"></span>
                        <span className="txt">
                          <b>{textoDireccion(d)}</b>
                          <small>
                            Zona {d.zona.nombre}
                            {d.referencias ? ` · ${d.referencias}` : ''}
                          </small>
                        </span>
                        <span className="der-op">{pesos(d.zona.costoEnvio)}</span>
                      </label>
                    ))}
                  </div>
                  <button type="button" className="enlace sub-r" onClick={() => usarDireccionNueva(true)}>
                    + Agregar otra dirección
                  </button>
                </div>
              )}

              {nueva && (
                <form className="bloque" noValidate onSubmit={(e) => e.preventDefault()}>
                  <p className="rotulo titulo-bloque">Nueva dirección</p>
                  <div className="rejilla3">
                    {campoTexto('calle', 'Calle *', { maxLength: 150, autoComplete: 'address-line1' })}
                    {campoTexto('numero', 'Número *', { maxLength: 20 })}
                    {campoTexto('colonia', 'Colonia *', { maxLength: 100 })}
                  </div>
                  <div className={fuera || errores.zona ? 'campo error' : 'campo'}>
                    <label htmlFor="zona">Zona de envío *</label>
                    <select
                      id="zona"
                      ref={(el) => (campos.current.zona = el)}
                      value={valores.zona}
                      onChange={(e) => cambiarCampo('zona', e.target.value)}
                      required
                      aria-describedby="ayuda-zona error-zona"
                      aria-invalid={String(Boolean(errores.zona))}
                    >
                      <option value="">Elige tu zona</option>
                      {zonas.map((z) => (
                        <option key={z.idZona} value={z.idZona}>
                          {z.nombre} — {pesos(z.costoEnvio)}
                        </option>
                      ))}
                      <option value="fuera">Mi colonia no aparece</option>
                    </select>
                    <p className="nota-error" id="error-zona" aria-live="polite">
                      {errores.zona}
                    </p>
                    <p className="ayuda" id="ayuda-zona">
                      {fuera ? 'Esta dirección está fuera de nuestras zonas de envío.' : 'El costo del envío depende de la zona.'}
                    </p>
                  </div>
                  <div className="campo">
                    <label htmlFor="referencias">Referencias</label>
                    <input
                      id="referencias"
                      maxLength={255}
                      placeholder="Color de la casa, entre qué calles…"
                      value={valores.referencias}
                      onChange={(e) => cambiarCampo('referencias', e.target.value)}
                    />
                  </div>
                  {hayGuardadas && (
                    <button type="button" className="enlace sub-r" onClick={() => usarDireccionNueva(false)}>
                      Usar una dirección guardada
                    </button>
                  )}
                </form>
              )}
            </section>
          )}

          {!domicilio && (
            <section>
              <div className="bloque caja lila caja-icono">
                <div className="icono-morado">
                  <Icono nombre="tienda" />
                </div>
                <div>
                  <h3>Lili's Boutique</h3>
                  <p className="meta">Centro de Cd. Obregón, Sonora</p>
                  <p className="nota">
                    Te enviamos un correo cuando tu pedido esté listo. Si eliges pagar en la boutique, lleva tu folio de pago.
                  </p>
                </div>
              </div>
            </section>
          )}

          <div className="acciones">
            <Link className="enlace" to="/bolsa">
              <Icono nombre="atras" /> Volver a la bolsa
            </Link>
            <button type="button" className="btn" onClick={continuar} disabled={enviando || (botonNueva && fuera)}>
              {botonNueva ? 'Guardar y continuar' : 'Continuar al método de pago'} <Icono nombre="flecha" />
            </button>
          </div>
        </div>

        <aside className="lado">
          <div className="cabeza">
            <h2>Resumen de Compra</h2>
            <span className="rotulo">{carrito ? prendas(piezas) : ''}</span>
          </div>
          <div>
            {errorBolsa && <p className="meta">No pudimos cargar tu bolsa.</p>}
            {carrito &&
              carrito.detalles.map((d) => (
                <div className="mini" key={d.idDetallePedido}>
                  <Foto categoria={d.categoria} url={d.imagenURL} />
                  <div>
                    <b>{d.nombre}</b>
                    <span className="meta">
                      {talla(d.talla)} · {d.color} · Cant: {d.cantidad}
                    </span>
                  </div>
                  <span className="precio">{pesos(d.precioUnitario * d.cantidad)}</span>
                </div>
              ))}
          </div>
          <div className="totales">
            <div className="fila">
              <span>Subtotal</span>
              <span className="mono">{carrito ? pesos(carrito.subtotal) : '—'}</span>
            </div>
            {!domicilio ? (
              <div className="fila cortesia">
                <span>Recoger en boutique</span>
                <span className="mono">{pesos(0)}</span>
              </div>
            ) : zona ? (
              <div className="fila">
                <span>Envío (zona {zona.nombre})</span>
                <span className="mono">{pesos(envio)}</span>
              </div>
            ) : (
              <div className="fila">
                <span>Envío</span>
                <span className="meta">Elige una dirección válida</span>
              </div>
            )}
          </div>
          <div className="total">
            <strong>TOTAL</strong>
            <span>{carrito ? <PesosGrande n={carrito.subtotal + envio} /> : '—'}</span>
          </div>
        </aside>
      </div>
    </PaginaClienta>
  );
}
