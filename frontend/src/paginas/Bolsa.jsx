// Bolsa de compra: ver, cambiar cantidad, eliminar y proceder al pago.
// Pasos 4-6 del CU Realizar Pedido, flujos 2.2.1, 2.2.6 y 2.2.9.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { borrar, guardar } from '../lib/almacen.js';
import { pesos, prendas, talla } from '../lib/formatos.js';
import { useSesion } from '../lib/sesion.jsx';
import { Avisos, Foto, Icono, PesosGrande, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';

// El servidor responde "Solo quedan N piezas de ...", "Solo queda 1 pieza de ..."
// o "Ya no quedan piezas de ...", siempre terminando en "<nombre> talla <talla> color <color>".
// Regresa { idDetallePedido: piezas que si hay } con lo que ya se sabia.
function marcarSinExistencia(carrito, sinExistencia, mensaje) {
  const hay = Number((mensaje.match(/Solo quedan? (\d+)/) || [])[1] || 0);
  const nuevo = { ...sinExistencia };
  carrito.detalles.forEach((d) => {
    if (mensaje.endsWith(`${d.nombre} talla ${d.talla} color ${d.color}`)) {
      nuevo[d.idDetallePedido] = hay;
    }
  });
  return nuevo;
}

export default function Bolsa() {
  useTitulo("Bolsa de compra · Lili's Boutique");
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const { actualizarBolsa } = useSesion();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [carrito, setCarrito] = useState(undefined); // undefined mientras carga
  // idDetallePedido -> piezas que si hay, cuando no alcanza la existencia (2.2.6-A).
  const [sinExistencia, setSinExistencia] = useState({});
  const [procediendo, setProcediendo] = useState(false);

  useEffect(() => {
    // 2.2.9: venimos de otra pagina porque la reserva vencio.
    if (params.get('reserva') === 'vencida') {
      borrar('lb.reserva');
      mostrarAviso(
        'alerta',
        'Se terminó el tiempo para completar tu compra.',
        'Liberamos las prendas que tenías apartadas; tu bolsa sigue aquí. Vuelve a proceder al pago para apartarlas otra vez.',
      );
    }
    api('GET', '/carrito').then(setCarrito, avisoDeError);
  }, [params, mostrarAviso, avisoDeError]);

  useEffect(() => {
    if (carrito !== undefined) {
      actualizarBolsa();
    }
  }, [carrito, actualizarBolsa]);

  // 2.2.1: cambiar cantidad. Con 0 el servidor elimina la prenda.
  async function cambiarCantidad(detalle, cantidad) {
    limpiarAvisos();
    if (cantidad > detalle.cantidad && cantidad > (sinExistencia[detalle.idDetallePedido] ?? detalle.stock)) {
      mostrarAviso('alerta', 'Stock máximo alcanzado');
      return;
    }
    try {
      setCarrito(await api('PATCH', `/carrito/prendas/${detalle.idDetallePedido}`, { cantidad }));
    } catch (error) {
      if (error.error === 'SinExistenciaError') {
        setSinExistencia(marcarSinExistencia(carrito, sinExistencia, error.message));
        mostrarAviso('alerta', 'Stock máximo alcanzado', error.message);
        return;
      }
      avisoDeError(error);
    }
  }

  async function eliminar(idDetallePedido) {
    limpiarAvisos();
    try {
      setCarrito(await api('DELETE', `/carrito/prendas/${idDetallePedido}`));
    } catch (error) {
      avisoDeError(error);
    }
  }

  // Paso 6: validar existencia y apartar las prendas 15 minutos.
  async function procederAlPago() {
    limpiarAvisos();
    setProcediendo(true);
    try {
      const respuesta = await api('POST', '/carrito/proceder-al-pago');
      guardar('lb.reserva', { expiraEn: respuesta.expiraEn });
      navegar('/entrega');
    } catch (error) {
      setProcediendo(false);
      if (error.error === 'SinExistenciaError') {
        setSinExistencia(marcarSinExistencia(carrito, sinExistencia, error.message));
        mostrarAviso(
          'error',
          'Una prenda ya no tiene suficiente existencia.',
          'Ajusta la cantidad o elimínala para continuar. No apartamos nada todavía.',
        );
        return;
      }
      if (error.error === 'CarritoVacioError') {
        setCarrito(null);
        return;
      }
      avisoDeError(error);
    }
  }

  const vacia = carrito === null || (carrito && carrito.detalles.length === 0);
  const piezas = carrito ? carrito.detalles.reduce((suma, d) => suma + d.cantidad, 0) : 0;
  // 02-C: mientras haya una prenda marcada no se puede proceder.
  const hayError =
    carrito &&
    carrito.detalles.some((d) => {
      const hay = sinExistencia[d.idDetallePedido];
      return hay !== undefined && d.cantidad > hay;
    });

  return (
    <PaginaClienta paso={1}>
      <Avisos aviso={aviso} />

      {/* 02-D: bolsa vacia */}
      {vacia && (
        <div className="vacio-box">
          <div className="circulo info">
            <Icono nombre="bolsa" />
          </div>
          <h1>Tu bolsa está vacía</h1>
          <p className="meta">Agrega al menos una prenda para hacer tu pedido.</p>
          <Link to="/catalogo" className="btn" style={{ width: 280, marginTop: 12 }}>
            Ver la colección
          </Link>
        </div>
      )}

      {/* 02-A, 02-B, 02-C y 02-E */}
      {carrito && !vacia && (
        <div className="dos">
          <div>
            <div className="cabeza">
              <h1 style={{ margin: 0 }}>Bolsa de Compra</h1>
              <span className="rotulo">{prendas(piezas)}</span>
            </div>
            <div>
              {carrito.detalles.map((d) => {
                const hay = sinExistencia[d.idDetallePedido] ?? d.stock;
                const falta = hay !== undefined && d.cantidad > hay;
                return (
                  <div key={d.idDetallePedido} className={falta ? 'item error' : 'item'}>
                    <Foto categoria={d.categoria} url={d.imagenURL} />
                    <div>
                      <h3>{d.nombre}</h3>
                      <p className="meta">
                        Talla: {talla(d.talla)} · Color: {d.color}
                      </p>
                      <p className="meta mono">{pesos(d.precioUnitario)} c/u</p>
                      <div className="cant">
                        <button type="button" onClick={() => cambiarCantidad(d, d.cantidad - 1)} aria-label="Quitar una">
                          −
                        </button>
                        <b>{d.cantidad}</b>
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(d, d.cantidad + 1)}
                          aria-label="Agregar una"
                          disabled={d.cantidad >= hay}
                          title={d.cantidad >= hay ? 'Stock máximo alcanzado' : undefined}
                        >
                          +
                        </button>
                      </div>
                      {falta && (
                        <p className="nota-error">
                          Pediste {d.cantidad} y solo {hay === 1 ? 'hay 1 disponible' : `hay ${hay} disponibles`}.
                        </p>
                      )}
                    </div>
                    <div className="der">
                      <button type="button" className="quitar" onClick={() => eliminar(d.idDetallePedido)} aria-label="Eliminar">
                        ×
                      </button>
                      <div>
                        <p className="rotulo" style={{ textAlign: 'right' }}>
                          Subtotal
                        </p>
                        <p className="precio">{pesos(d.precioUnitario * d.cantidad)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 24 }}>
              <Link to="/catalogo" className="enlace">
                <Icono nombre="atras" /> Seguir comprando
              </Link>
            </div>
          </div>

          <aside className="lado">
            <div className="cabeza">
              <h2>Resumen del Pedido</h2>
            </div>
            <div style={{ paddingTop: 12 }}>
              <div className="fila">
                <span>Subtotal ({prendas(piezas)})</span>
                <span className="mono">{pesos(carrito.subtotal)}</span>
              </div>
              <div className="fila">
                <span>Envío</span>
                <span className="meta">Se calcula en el siguiente paso</span>
              </div>
              <div className="fila">
                <span className="meta">Precios con IVA incluido</span>
              </div>
            </div>
            <div className="total">
              <strong>TOTAL ESTIMADO</strong>
              <span>
                <PesosGrande n={carrito.subtotal} />
              </span>
            </div>
            <div className="pila">
              <button type="button" className="btn" onClick={procederAlPago} disabled={hayError || procediendo}>
                Proceder al pago <Icono nombre="flecha" />
              </button>
              <p className="meta centro">
                {hayError
                  ? 'Corrige la cantidad marcada para continuar.'
                  : 'Al continuar apartamos tus prendas por 15 minutos mientras terminas tu compra.'}
              </p>
            </div>
          </aside>
        </div>
      )}
    </PaginaClienta>
  );
}
