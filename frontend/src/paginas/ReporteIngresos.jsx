// CU Generar Reporte de Ingresos (solo la Duena): elige un periodo y ve lo que entro.
// Pantallas 08-A a 08-H del prototipo.
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { api, urlArchivo } from '../lib/api.js';
import { pesos } from '../lib/formatos.js';
import { Avisos, Icono, PesosGrande, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaPanel } from '../componentes/Plantilla.jsx';
import { useSesion } from '../lib/sesion.jsx';

// Hora de Cd. Obregon (UTC-7 todo el año), igual que en el backend.
const ZONA = 'America/Hermosillo';
const FORMAS = { TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', CONTRA_ENTREGA: 'Pago en boutique' };
const ENTREGAS = { DOMICILIO: 'Domicilio', RECOGER_EN_BOUTIQUE: 'Recoger en boutique' };
const DIA = 24 * 60 * 60 * 1000;

// hoy() -> '2026-11-29' con la fecha de la compu
function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- Textos de fechas ----------
function fechaCorta(valor) {
  return new Date(valor).toLocaleDateString('es-MX', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' });
}

function fechaHora(valor) {
  const opciones = { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false };
  return `${fechaCorta(valor)} ${new Date(valor).toLocaleTimeString('es-MX', opciones)}`;
}

function nombreDia(valor) {
  const nombre = new Date(valor).toLocaleDateString('es-MX', { timeZone: ZONA, weekday: 'long' });
  return nombre[0].toUpperCase() + nombre.slice(1);
}

function textoPeriodo(r) {
  if (r.tipo === 'dia') {
    return `${nombreDia(r.inicio)} ${fechaCorta(r.inicio)}`;
  }
  if (r.tipo === 'semana') {
    return `Semana del lunes ${fechaCorta(r.inicio)} al domingo ${fechaCorta(r.fin)}`;
  }
  if (r.tipo === 'mes') {
    const mes = new Date(r.inicio)
      .toLocaleDateString('es-MX', { timeZone: ZONA, month: 'long', year: 'numeric' })
      .replace(' de ', ' ');
    return `${mes[0].toUpperCase()}${mes.slice(1)} · del ${fechaCorta(r.inicio)} al ${fechaCorta(r.fin)}`;
  }
  return `Del ${fechaCorta(r.inicio)} al ${fechaCorta(r.fin)}`;
}

// '2026-11-23' -> 'Lun 23' en la semana, '23' en el mes
function etiquetaDia(texto, conNombre) {
  const dia = Number(texto.slice(8));
  if (!conNombre) {
    return dia;
  }
  const nombre = new Date(`${texto}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '');
  return `${nombre[0].toUpperCase()}${nombre.slice(1, 3)} ${dia}`;
}

// 2.2.2: las mismas reglas que revisa el backend, para avisar antes.
// Regresa { url } o { campo, mensaje } si algo esta mal.
function validarFechas(tipo, fecha, desde, hasta) {
  if (tipo !== 'rango') {
    if (!fecha) {
      return { campo: 'fecha', mensaje: 'Elige una fecha.' };
    }
    const dia = tipo === 'mes' ? `${fecha}-01` : fecha;
    if (dia > hoy()) {
      return { campo: 'fecha', mensaje: 'No puedes elegir fechas posteriores a hoy.' };
    }
    return { url: `/boutique/reportes/ingresos?tipo=${tipo}&fecha=${dia}` };
  }
  if (!desde) return { campo: 'desde', mensaje: 'Captura la fecha de inicio.' };
  if (!hasta) return { campo: 'hasta', mensaje: 'Captura la fecha de fin.' };
  if (hasta < desde) return { campo: 'hasta', mensaje: 'Debe ser igual o posterior a la fecha de inicio.' };
  if (hasta > hoy()) return { campo: 'hasta', mensaje: 'No puedes elegir fechas posteriores a hoy.' };
  if (new Date(hasta) - new Date(desde) >= 366 * DIA) {
    return { campo: 'hasta', mensaje: 'El rango no puede ser mayor a un año.' };
  }
  return { url: `/boutique/reportes/ingresos?tipo=rango&desde=${desde}&hasta=${hasta}` };
}

// ---------- Grafica de ingresos por dia ----------
const ALTO = 150; // px que mide la barra del monto mas alto
// De abajo hacia arriba: tarjeta, transferencia y pago en boutique.
const APILADO = [['TARJETA', 1], ['TRANSFERENCIA', 2], ['CONTRA_ENTREGA', 3]];

// 1234 -> 1500, para que el eje tenga numeros redondos
function topeRedondo(n) {
  if (n <= 0) return 1000;
  const base = 10 ** Math.floor(Math.log10(n));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * base >= n) * base;
}

function pesosCortos(n) {
  return `$${Math.round(n).toLocaleString('es-MX')}`;
}

function piezasTexto(n) {
  return n === 1 ? '1 pieza' : `${n} piezas`;
}

function pedidosTexto(n) {
  return n === 1 ? '1 pedido' : `${n} pedidos`;
}

// Una barra por dia, partida por forma de pago, con el eje en pesos.
// Con pocos dias se pone el monto arriba de cada barra y los pedidos abajo.
function Grafica({ dias, total }) {
  const tope = topeRedondo(Math.max(...dias.map((d) => d.monto)));
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => f * tope);
  const pocos = dias.length <= 10;
  // Con muchos dias (o en el celular) solo se pone la etiqueta de algunos.
  const caben = window.innerWidth < 560 ? 8 : 31;
  const cada = Math.ceil(dias.length / caben);
  const mejor = dias.reduce((a, b) => (b.monto > a.monto ? b : a));
  const conVentas = dias.filter((d) => d.monto > 0).length;
  const conNombre = dias.length <= 7;

  function detalle(d) {
    const partes = APILADO.filter(([f]) => d.porForma[f] > 0).map(([f]) => `${FORMAS[f]}: ${pesos(d.porForma[f])}`);
    return [`${etiquetaDia(d.fecha, true)} · ${pesos(d.monto)} · ${pedidosTexto(d.pedidos)}`, ...partes].join('\n');
  }

  return (
    <>
      <div className="grafica-marco">
        <div className="grafica">
          {marcas.map((v) => (
            <span key={v} className="guia" style={{ bottom: (v / tope) * ALTO }}>
              <em>{pesosCortos(v)}</em>
            </span>
          ))}
          {dias.map((d) =>
            d.monto === 0 ? (
              <div key={d.fecha} title={`${etiquetaDia(d.fecha, true)} · sin ingresos`}>
                <i className="cero"></i>
              </div>
            ) : (
              <div key={d.fecha} title={detalle(d)} className={d === mejor && dias.length > 1 ? 'mejor' : undefined}>
                {(pocos || d === mejor) && <b>{Math.round(d.monto).toLocaleString('es-MX')}</b>}
                {[...APILADO].reverse().map(([f, tono]) =>
                  d.porForma[f] > 0 ? (
                    <i key={f} className={`tono-${tono}`} style={{ height: Math.max(2, Math.round((d.porForma[f] / tope) * ALTO)) }}></i>
                  ) : null,
                )}
              </div>
            ),
          )}
        </div>
        <div className="ejes">
          {dias.map((d, i) => (
            <span key={d.fecha}>
              {i % cada === 0 ? etiquetaDia(d.fecha, conNombre) : ''}
              {pocos && <small>{d.pedidos > 0 ? pedidosTexto(d.pedidos) : '—'}</small>}
            </span>
          ))}
        </div>
      </div>

      <div className="leyenda">
        {APILADO.map(([f, tono]) => (
          <span key={f}>
            <i className={`tono-${tono}`}></i>
            {FORMAS[f]}
          </span>
        ))}
      </div>

      {dias.length > 1 && (
        <div className="resumen-grafica">
          <div>
            <p className="rotulo">Mejor día</p>
            <p>
              {etiquetaDia(mejor.fecha, true)} · <span className="mono">{pesos(mejor.monto)}</span>
            </p>
            <p className="meta">{pedidosTexto(mejor.pedidos)}</p>
          </div>
          <div>
            <p className="rotulo">Promedio por día</p>
            <p className="mono">{pesos(total / dias.length)}</p>
            <p className="meta">Contando los días sin ventas</p>
          </div>
          <div>
            <p className="rotulo">Días con ventas</p>
            <p>
              {conVentas} de {dias.length}
            </p>
            <p className="meta">{dias.length - conVentas} sin ingresos</p>
          </div>
        </div>
      )}
    </>
  );
}

// ---------- Clientas frecuentes ----------
// Se pueden ordenar por las veces que compraron o por lo que gastaron:
// 10 compras de $100 no es lo mismo que 3 de $500.
function ClientasFrecuentes({ clientas }) {
  const [orden, setOrden] = useState('gasto');
  const lista = [...clientas]
    .sort((a, b) =>
      orden === 'veces' ? b.pedidos - a.pedidos || b.gastado - a.gastado : b.gastado - a.gastado || b.pedidos - a.pedidos,
    )
    .slice(0, 5);
  return (
    <div className="caja">
      <div className="cabeza">
        <h2>Clientas frecuentes</h2>
        <div className="seg chico">
          {[
            ['gasto', 'Más gasto'],
            ['veces', 'Más veces'],
          ].map(([valor, texto]) => (
            <button key={valor} type="button" className={orden === valor ? 'sel' : undefined} onClick={() => setOrden(valor)}>
              {texto}
            </button>
          ))}
        </div>
      </div>
      <div className="desliza">
      <table className="tabla-pedidos tabla-clientas">
        <thead>
          <tr>
            <th>#</th>
            <th>Clienta</th>
            <th className="der">Compras</th>
            <th className="der">Gastó</th>
            <th className="der">Promedio por compra</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((c, i) => (
            <tr key={c.idCliente}>
              <td className="mono">{i + 1}</td>
              <td>{c.clienta}</td>
              <td className={orden === 'veces' ? 'mono der fuerte' : 'mono der'}>{c.pedidos}</td>
              <td className={orden === 'gasto' ? 'mono der fuerte' : 'mono der'}>{pesos(c.gastado)}</td>
              <td className="mono der">{pesos(c.promedio)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="meta">
        {clientas.length === 1 ? '1 clienta compró' : `${clientas.length} clientas compraron`} en este periodo
        {clientas.length > 5 ? '; se muestran las 5 primeras.' : '.'}
      </p>
    </div>
  );
}

// ---------- Categorias y tallas mas vendidas ----------
function Ranking({ titulo, filas }) {
  const tope = Math.max(...filas.map((f) => f.piezas), 1);
  return (
    <div className="caja">
      <div className="cabeza">
        <h2>{titulo}</h2>
        <span className="meta">Piezas vendidas</span>
      </div>
      {filas.map((f) => (
        <div key={f.nombre}>
          <div className="fila">
            <span>{f.nombre}</span>
            <span className="mono">
              {piezasTexto(f.piezas)}
              {f.monto !== undefined && ` · ${pesos(f.monto)}`}
            </span>
          </div>
          <div className="barra-h">
            <i style={{ width: `${(f.piezas / tope) * 100}%` }}></i>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Pedidos que todavia no se pagan ----------
function SinPagar({ pedidos }) {
  const porCobrar = pedidos.reduce((suma, p) => suma + p.total, 0);
  return (
    <div className="caja">
      <div className="cabeza">
        <h2>Clientas que todavía no pagan</h2>
        <span className="meta">
          {pedidos.length > 0 ? `${pedidosTexto(pedidos.length)} · ${pesos(porCobrar)} por cobrar` : 'Al día de hoy'}
        </span>
      </div>
      {pedidos.length === 0 ? (
        <p className="meta">Ninguna clienta tiene pagos pendientes en este momento.</p>
      ) : (
        <>
          <table className="tabla-pedidos">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Clienta</th>
                <th>Forma de pago</th>
                <th>Fecha límite</th>
                <th>Estado</th>
                <th className="der">Total</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map((p) => (
                <tr key={p.idPedido}>
                  <td className="mono">
                    <Link to={`/panel/pedidos/${p.idPedido}`}>{p.folio}</Link>
                  </td>
                  <td>{p.clienta}</td>
                  <td>{FORMAS[p.formaPago] || '—'}</td>
                  <td>{p.fechaLimitePago ? fechaHora(p.fechaLimitePago) : '—'}</td>
                  <td>
                    {p.subioComprobante ? (
                      <span className="estado revision">Comprobante por revisar</span>
                    ) : (
                      <span className="estado pendiente">Sin pagar</span>
                    )}
                  </td>
                  <td className="mono der">{pesos(p.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="tarjetas-pedidos">
            {pedidos.map((p) => (
              <div className="caja" key={p.idPedido}>
                <div className="fila">
                  <Link className="mono" to={`/panel/pedidos/${p.idPedido}`}>
                    {p.folio}
                  </Link>
                  <span className="mono">{pesos(p.total)}</span>
                </div>
                <div className="fila meta">
                  <span>{p.clienta}</span>
                  <span>{p.subioComprobante ? 'Comprobante por revisar' : 'Sin pagar'}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="meta">No cuentan en el total de ingresos hasta que se apruebe su pago.</p>
        </>
      )}
    </div>
  );
}

// Solo las transferencias traen captura.
function Comprobante({ pedido }) {
  if (pedido.formaPago !== 'TRANSFERENCIA' || !pedido.comprobanteURL) {
    return '—';
  }
  return (
    <a className="enlace sub-r" href={urlArchivo(pedido.comprobanteURL)} target="_blank" rel="noopener noreferrer">
      Ver captura
    </a>
  );
}

export default function ReporteIngresos() {
  useTitulo("Reporte de ingresos · Lili's Boutique");
  const { aviso, mostrarAviso, limpiarAvisos } = useAvisos();
  const { usuario } = useSesion();
  const [tipo, setTipo] = useState('mes');
  const [fecha, setFecha] = useState(() => hoy().slice(0, 7));
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [errores, setErrores] = useState({});
  const [reporte, setReporte] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [generado, setGenerado] = useState('');

  function elegirTipo(nuevo) {
    setTipo(nuevo);
    setErrores({});
    if (nuevo === 'mes') {
      setFecha(hoy().slice(0, 7));
    } else if (nuevo !== 'rango') {
      setFecha(hoy());
    }
  }

  // ---------- Pasos 4 a 6 ----------
  async function generar() {
    limpiarAvisos();
    setFallo(false);
    setErrores({});
    const revision = validarFechas(tipo, fecha, desde, hasta);
    if (!revision.url) {
      setErrores({ [revision.campo]: revision.mensaje });
      return;
    }
    try {
      setReporte(await api('GET', revision.url));
    } catch (error) {
      if (error.estado === 403) {
        // 2.2.5: el guard del backend respondio 403. No se muestra ninguna cifra.
        setSinPermiso(true);
      } else if (error.estado === 400) {
        setErrores({ [tipo === 'rango' ? 'hasta' : 'fecha']: error.message });
      } else {
        // 2.2.6: se queda el periodo elegido para volver a intentar.
        setReporte(null);
        setFallo(true);
        mostrarAviso(
          'error',
          'No se pudo generar el reporte, intenta de nuevo.',
          'Hubo un problema al consultar la información. Tu periodo sigue seleccionado.',
        );
      }
    }
  }

  // Paso 2: al entrar se muestra el mes en curso.
  useEffect(() => {
    generar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2.2.4: la impresion del navegador; el CSS esconde el menu y los botones.
  function imprimir() {
    const ahora = new Date().toLocaleString('es-MX', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'short' });
    flushSync(() => setGenerado(`Generado el ${ahora} por ${usuario.nombre} ${usuario.apellido}`));
    window.print();
  }

  function campoFecha(id, etiqueta, tipoInput, valor, cambiar, max) {
    return (
      <div className={errores[id] ? 'campo error' : 'campo'}>
        <label htmlFor={id}>{etiqueta}</label>
        <input id={id} type={tipoInput} value={valor} max={max} onChange={(e) => {
          cambiar(e.target.value);
          setErrores({});
        }} />
        {errores[id] && <p className="ayuda">{errores[id]}</p>}
      </div>
    );
  }

  if (sinPermiso) {
    return (
      <PaginaPanel nav="REPORTES">
        <div className="vacio-box">
          <div className="circulo error">
            <Icono nombre="candadoGrande" />
          </div>
          <h1>Solo la Dueña puede ver el reporte de ingresos</h1>
          <p className="meta">Si necesitas esta información, pídesela a Ana Lilia.</p>
          <Link className="btn sec" style={{ width: 260 }} to="/panel/pagos">
            Volver al panel
          </Link>
        </div>
      </PaginaPanel>
    );
  }

  const r = reporte;
  const etiquetas = { dia: 'Fecha', semana: 'Un día de la semana', mes: 'Mes' };

  return (
    <PaginaPanel nav="REPORTES">
      <section>
        <h1>Reporte de ingresos</h1>
        <p className="sub">{r ? textoPeriodo(r) : '\u00a0'}</p>
        <p className="meta solo-impresion">{generado}</p>

        {/* Pasos 2 a 4 y 2.2.1 / 2.2.2: elegir el periodo */}
        <form
          className="periodo"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            generar();
          }}
        >
          <div>
            <p className="rotulo">Periodo</p>
            <div className="seg">
              {[
                ['dia', 'Día'],
                ['semana', 'Semana'],
                ['mes', 'Mes'],
                ['rango', 'Rango de fechas'],
              ].map(([valor, texto]) => (
                <button key={valor} type="button" className={tipo === valor ? 'sel' : undefined} onClick={() => elegirTipo(valor)}>
                  {texto}
                </button>
              ))}
            </div>
          </div>
          {tipo !== 'rango' &&
            campoFecha(
              'fecha',
              etiquetas[tipo],
              tipo === 'mes' ? 'month' : 'date',
              fecha,
              setFecha,
              tipo === 'mes' ? hoy().slice(0, 7) : hoy(),
            )}
          {tipo === 'rango' && campoFecha('desde', 'Desde', 'date', desde, setDesde, hoy())}
          {tipo === 'rango' && campoFecha('hasta', 'Hasta', 'date', hasta, setHasta, hoy())}
          <button type="submit" className="btn chico">
            Generar reporte
          </button>
          <button type="button" className="btn sec chico imprimir" onClick={imprimir}>
            <Icono nombre="imprimir" /> Imprimir
          </button>
        </form>

        <Avisos aviso={aviso} />
        {fallo && (
          <button type="button" className="btn sec chico" onClick={generar}>
            Volver a intentar
          </button>
        )}

        {/* Paso 6 */}
        {r && (
          <div>
            <div className="kpis">
              <div className="caja lila kpi">
                <p className="rotulo">Total de ingresos</p>
                <p className="cifra grande">
                  <PesosGrande n={r.total} />
                </p>
                <p className="meta">{r.pedidosPagados === 1 ? '1 pedido pagado' : `${r.pedidosPagados} pedidos pagados`}</p>
              </div>
              {r.pedidosPagados > 0 && (
                <>
                  <div className="caja kpi">
                    <p className="rotulo">Pedidos pagados</p>
                    <p className="cifra">{r.pedidosPagados}</p>
                    <p className="meta">Solo pagos aprobados</p>
                  </div>
                  <div className="caja kpi">
                    <p className="rotulo">Promedio por pedido</p>
                    <p className="cifra">
                      <PesosGrande n={r.promedio} />
                    </p>
                    <p className="meta">Total entre pedidos pagados</p>
                  </div>
                </>
              )}
            </div>

            {r.pedidosPagados > 0 ? (
              <div>
                <div className="par">
                  <div className="caja">
                    <div className="cabeza">
                      <h2>De dónde vienen</h2>
                    </div>
                    <div className="fila">
                      <span>Venta de prendas</span>
                      <span className="mono">{pesos(r.ventaPrendas)}</span>
                    </div>
                    <div className="fila">
                      <span>Costos de envío</span>
                      <span className="mono">{pesos(r.costosEnvio)}</span>
                    </div>
                    <div className="total">
                      <strong>TOTAL</strong>
                      <span>
                        <PesosGrande n={r.total} />
                      </span>
                    </div>
                  </div>
                  <div className="caja">
                    <div className="cabeza">
                      <h2>Por forma de pago</h2>
                    </div>
                    <div>
                      {r.porFormaPago.map((f, i) => (
                        <div key={f.forma}>
                          <div className="fila">
                            <span>{FORMAS[f.forma]}</span>
                            <span className="mono">
                              {pesos(f.monto)} · {f.porcentaje.toFixed(1)}%
                            </span>
                          </div>
                          <div className="barra-h">
                            <i className={`tono-${i + 1}`} style={{ width: `${f.porcentaje}%` }}></i>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="caja">
                  <div className="cabeza">
                    <h2>Ingresos por día</h2>
                    <span className="meta">En pesos</span>
                  </div>
                  <Grafica dias={r.porDia} total={r.total} />
                </div>

                <div className="par">
                  <Ranking
                    titulo="Categorías más vendidas"
                    filas={r.categorias.map((c) => ({ nombre: c.categoria, piezas: c.piezas, monto: c.monto }))}
                  />
                  <Ranking titulo="Tallas más vendidas" filas={r.tallas.map((t) => ({ nombre: t.talla, piezas: t.piezas }))} />
                </div>

                <ClientasFrecuentes clientas={r.clientas} />

                <div className="caja">
                  <div className="cabeza">
                    <h2>Pedidos pagados</h2>
                    <span className="meta">Ordenados por fecha de pago</span>
                  </div>
                  <table className="tabla-pedidos">
                    <thead>
                      <tr>
                        <th>Pedido</th>
                        <th>Fecha de pago</th>
                        <th>Clienta</th>
                        <th>Forma de pago</th>
                        <th>Entrega</th>
                        <th>Comprobante</th>
                        <th className="der">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.pedidos.map((p) => (
                        <tr key={p.folio}>
                          <td className="mono">
                            <Link to={`/panel/pedidos/${p.idPedido}`}>{p.folio}</Link>
                          </td>
                          <td>{fechaHora(p.fechaAprobacion)}</td>
                          <td>{p.clienta}</td>
                          <td>{FORMAS[p.formaPago]}</td>
                          <td>{ENTREGAS[p.metodoEntrega] || '—'}</td>
                          <td>
                            <Comprobante pedido={p} />
                          </td>
                          <td className="mono der">{pesos(p.monto)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {/* En el celular la tabla se cambia por tarjetas */}
                  <div className="tarjetas-pedidos">
                    {r.pedidos.map((p) => (
                      <div className="caja" key={p.folio}>
                        <div className="fila">
                          <b className="mono">{p.folio}</b>
                          <span className="mono">{pesos(p.monto)}</span>
                        </div>
                        <div className="fila meta">
                          <span>{p.clienta}</span>
                          <span>{fechaHora(p.fechaAprobacion)}</span>
                        </div>
                        <div className="fila meta">
                          <span>{FORMAS[p.formaPago]}</span>
                          <span>{ENTREGAS[p.metodoEntrega] || '—'}</span>
                        </div>
                        {p.comprobanteURL && (
                          <div className="fila meta">
                            <span>Comprobante</span>
                            <Comprobante pedido={p} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              // 2.2.3
              <div className="sin-ingresos">
                <div className="circulo info">
                  <Icono nombre="info" />
                </div>
                <div>
                  <h2>No hay ingresos en este periodo</h2>
                  <p className="meta">
                    No se aprobó ningún pago en esas fechas. Los pedidos pendientes o cancelados no cuentan como ingreso.
                  </p>
                </div>
              </div>
            )}

            <SinPagar pedidos={r.sinPagar} />
          </div>
        )}
      </section>
    </PaginaPanel>
  );
}
