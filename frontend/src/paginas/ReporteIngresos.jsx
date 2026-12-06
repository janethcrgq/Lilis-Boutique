// CU Generar Reporte de Ingresos (solo la Duena): elige un periodo y ve lo que entro.
// Pantallas 08-A a 08-H del prototipo.
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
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

// Una barra por dia. Con pocos dias se pone el monto arriba de cada barra.
function Grafica({ dias }) {
  const tope = Math.max(...dias.map((d) => d.monto), 1);
  const conMontos = dias.length <= 10;
  // Con muchos dias (o en el celular) solo se pone la etiqueta de algunos.
  const caben = window.innerWidth < 560 ? 8 : 31;
  const cada = Math.ceil(dias.length / caben);
  return (
    <>
      <div className="grafica">
        {dias.map((d) =>
          d.monto === 0 ? (
            <div key={d.fecha}>
              <i className="cero"></i>
            </div>
          ) : (
            <div key={d.fecha} title={`${d.fecha}: ${pesos(d.monto)}`}>
              {conMontos && <b>{Math.round(d.monto).toLocaleString('es-MX')}</b>}
              <i style={{ height: Math.max(2, Math.round((d.monto / tope) * 150)) }}></i>
            </div>
          ),
        )}
      </div>
      <div className="ejes">
        {dias.map((d, i) => (
          <span key={d.fecha}>{i % cada === 0 ? etiquetaDia(d.fecha, dias.length <= 7) : ''}</span>
        ))}
      </div>
    </>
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
                  <Grafica dias={r.porDia} />
                </div>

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
                        <th className="der">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.pedidos.map((p) => (
                        <tr key={p.folio}>
                          <td className="mono">{p.folio}</td>
                          <td>{fechaHora(p.fechaAprobacion)}</td>
                          <td>{p.clienta}</td>
                          <td>{FORMAS[p.formaPago]}</td>
                          <td>{ENTREGAS[p.metodoEntrega] || '—'}</td>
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
          </div>
        )}
      </section>
    </PaginaPanel>
  );
}
