// Panel de pagos: la Duena aprueba transferencias (2.2.3) y la Vendedora cobra con folio (2.2.4).
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiPanel, urlArchivo } from '../lib/api.js';
import { fechaHora, pesos } from '../lib/formatos.js';
import { useSesion } from '../lib/sesion.jsx';
import { Avisos, Icono, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaPanel } from '../componentes/Plantilla.jsx';

export default function PanelPagos() {
  useTitulo("Panel de pagos · Lili's Boutique");
  const { idPersonal } = useSesion();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  // La Duena entra a transferencias y la Vendedora a cobro.
  const [tab, setTab] = useState(idPersonal === 2 ? 'cobro' : 'transferencias');
  const [pagos, setPagos] = useState([]);
  const [aprobando, setAprobando] = useState(null);
  const [folio, setFolio] = useState('');
  const [folioNoExiste, setFolioNoExiste] = useState(false);
  const [encontrado, setEncontrado] = useState(null);
  const [cobrando, setCobrando] = useState(false);
  const [cobrado, setCobrado] = useState(null);
  const campoFolio = useRef(null);

  const cargarTransferencias = useCallback(async () => {
    try {
      setPagos(await apiPanel('GET', '/boutique/transferencias'));
    } catch (error) {
      avisoDeError(error);
    }
  }, [avisoDeError]);

  useEffect(() => {
    if (tab === 'transferencias') {
      cargarTransferencias();
    } else {
      campoFolio.current?.focus();
    }
  }, [tab, cargarTransferencias]);

  function cambiarTab(nuevo) {
    limpiarAvisos();
    setTab(nuevo);
  }

  async function aprobar(idPago) {
    limpiarAvisos();
    setAprobando(idPago);
    try {
      const pago = await apiPanel('POST', `/boutique/transferencias/${idPago}/aprobar`);
      mostrarAviso(
        'ok',
        `Pago del pedido ${pago.numPedido} aprobado.`,
        `El pedido quedó pagado y le avisamos a ${pago.nombreClienta} por correo.`,
      );
    } catch (error) {
      setAprobando(null);
      avisoDeError(error);
      return;
    }
    setAprobando(null);
    cargarTransferencias();
  }

  async function buscarFolio(e) {
    e.preventDefault();
    limpiarAvisos();
    try {
      setEncontrado(await apiPanel('GET', `/boutique/folios/${encodeURIComponent(folio.trim())}`));
      setFolioNoExiste(false);
    } catch (error) {
      setEncontrado(null);
      if (error.estado === 404) {
        setFolioNoExiste(true);
        return;
      }
      avisoDeError(error);
    }
  }

  async function cobrar() {
    limpiarAvisos();
    setCobrando(true);
    try {
      await apiPanel('POST', `/boutique/folios/${encodeURIComponent(encontrado.folio)}/cobrar`);
    } catch (error) {
      setCobrando(false);
      avisoDeError(error);
      return;
    }
    setCobrando(false);
    setCobrado(encontrado);
  }

  function otroFolio() {
    setEncontrado(null);
    setCobrado(null);
    setFolio('');
    setTimeout(() => campoFolio.current?.focus());
  }

  return (
    <PaginaPanel nav="PAGOS">
      <h1>Pagos</h1>
      <div className="tabs">
        <button type="button" className={tab === 'transferencias' ? 'sel' : undefined} onClick={() => cambiarTab('transferencias')}>
          Transferencias por aprobar{pagos.length > 0 && <i>{pagos.length}</i>}
        </button>
        <button type="button" className={tab === 'cobro' ? 'sel' : undefined} onClick={() => cambiarTab('cobro')}>
          Cobro en boutique
        </button>
      </div>
      <Avisos aviso={aviso} />

      {/* 07-A y 07-B: la Duena aprueba transferencias */}
      {tab === 'transferencias' && (
        <section>
          <table>
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Clienta</th>
                <th>Monto</th>
                <th>Referencia</th>
                <th>Comprobante</th>
                <th>Fecha límite</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pagos.map((p) => (
                <tr key={p.idPago}>
                  <td className="mono">{p.numPedido}</td>
                  <td>{p.nombreClienta}</td>
                  <td className="mono">{pesos(p.monto)}</td>
                  <td className="mono">{p.numeroReferencia || '—'}</td>
                  <td>
                    <a
                      className="archivo"
                      style={{ padding: '6px 10px' }}
                      href={urlArchivo(p.comprobanteURL)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="ext">{p.comprobanteURL.split('.').pop().toUpperCase()}</span>Ver comprobante
                    </a>
                  </td>
                  <td>{fechaHora(p.fechaLimitePago, ' ')}</td>
                  <td>
                    <button type="button" className="btn chico" disabled={aprobando === p.idPago} onClick={() => aprobar(p.idPago)}>
                      Aprobar pago
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pagos.length === 0 && (
            <p className="meta" style={{ marginTop: 16 }}>
              No hay transferencias por aprobar.
            </p>
          )}
          <p className="meta" style={{ marginTop: 16 }}>
            Revisa que el monto y el concepto (folio LB-…) coincidan con el depósito en la cuenta antes de aprobar.
          </p>
        </section>
      )}

      {/* 07-C, 07-D y 07-E: la Vendedora cobra con el folio CE-… */}
      {tab === 'cobro' && (
        <section>
          {!cobrado && (
            <div>
              <form className="rejilla" style={{ maxWidth: 520, alignItems: 'end' }} onSubmit={buscarFolio}>
                <div className={folioNoExiste ? 'campo error' : 'campo'} style={{ margin: 0 }}>
                  <label htmlFor="folio">Folio de pago</label>
                  <input
                    id="folio"
                    ref={campoFolio}
                    className="mono"
                    placeholder="CE-000001"
                    autoComplete="off"
                    required
                    value={folio}
                    onChange={(e) => setFolio(e.target.value)}
                  />
                  {folioNoExiste && <p className="ayuda">No hay un pago pendiente con ese folio.</p>}
                </div>
                <button type="submit" className="btn sec chico" style={{ height: 44 }}>
                  Buscar
                </button>
              </form>

              {encontrado && (
                <div className="dos" style={{ marginTop: 32 }}>
                  <div className="caja" style={{ margin: 0 }}>
                    <dl className="datos">
                      <dt>Pedido</dt>
                      <dd className="mono">{encontrado.numPedido}</dd>
                      <dt>Clienta</dt>
                      <dd>{encontrado.nombreClienta}</dd>
                      <dt>Entrega</dt>
                      <dd>Recoger en boutique</dd>
                      <dt>Fecha límite</dt>
                      <dd>{fechaHora(encontrado.fechaLimitePago, ' ')}</dd>
                    </dl>
                  </div>
                  <div>
                    <div className="caja lila" style={{ marginBottom: 16 }}>
                      <p className="rotulo">Total a cobrar</p>
                      <p className="folio" style={{ fontSize: 34 }}>
                        {pesos(encontrado.monto)}
                      </p>
                    </div>
                    <button type="button" className="btn" onClick={cobrar} disabled={cobrando}>
                      Registrar cobro
                    </button>
                    <p className="meta centro" style={{ marginTop: 10 }}>
                      Cobra con tarjeta o efectivo antes de registrar.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {cobrado && (
            <div className="vacio-box">
              <div className="circulo ok">
                <Icono nombre="ok" />
              </div>
              <h1>Cobro registrado</h1>
              <p className="meta">
                Folio <span className="mono">{cobrado.folio}</span> · Pedido <span className="mono">{cobrado.numPedido}</span> ·{' '}
                {pesos(cobrado.monto)}
              </p>
              <p className="meta">Ya puedes entregarle sus prendas a {cobrado.nombreClienta}.</p>
              <button type="button" className="btn sec" style={{ width: 260, marginTop: 8 }} onClick={otroFolio}>
                Cobrar otro folio
              </button>
            </div>
          )}
        </section>
      )}
    </PaginaPanel>
  );
}
