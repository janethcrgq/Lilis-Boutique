// Mis pedidos: lista los pedidos de la clienta y lleva a su estado.
// Desde aqui la clienta vuelve a un pedido pendiente para pagarlo o subir su comprobante (2.2.3).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { fecha, pesos, prendas } from '../lib/formatos.js';
import { Avisos, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';

const ESTADOS = {
  PENDIENTE_DE_PAGO: { texto: 'Pendiente de pago', clase: 'pendiente' },
  PAGADO: { texto: 'Pagado', clase: 'pagado' },
  ENVIADO: { texto: 'Enviado', clase: 'pagado' },
  ENTREGADO: { texto: 'Entregado', clase: 'pagado' },
  CANCELADO: { texto: 'Cancelado', clase: 'cancelado' },
};

export default function MisPedidos() {
  useTitulo("Mis pedidos · Lili's Boutique");
  const { aviso, avisoDeError } = useAvisos();
  const [pedidos, setPedidos] = useState(null);

  useEffect(() => {
    api('GET', '/pedidos').then(setPedidos, avisoDeError);
  }, [avisoDeError]);

  return (
    <PaginaClienta>
      <h1>Mis pedidos</h1>
      <p className="sub">Entra a un pedido para ver su estado, pagarlo o subir tu comprobante.</p>
      <Avisos aviso={aviso} />

      {pedidos && pedidos.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Fecha</th>
              <th>Prendas</th>
              <th>Entrega</th>
              <th>Total</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((p) => {
              const piezas = p.detalles.reduce((suma, d) => suma + d.cantidad, 0);
              const estado = ESTADOS[p.estadoPedido];
              const pagar = p.estadoPedido === 'PENDIENTE_DE_PAGO';
              return (
                <tr key={p.idPedido}>
                  <td className="mono">{p.numPedido}</td>
                  <td>{fecha(p.fecha)}</td>
                  <td>{prendas(piezas)}</td>
                  <td>{p.metodoEntrega === 'RECOGER_EN_BOUTIQUE' ? 'Recoger en boutique' : 'A domicilio'}</td>
                  <td className="mono">{pesos(p.total)}</td>
                  <td>
                    <span className={`estado ${estado.clase}`}>{estado.texto}</span>
                  </td>
                  <td>
                    <Link className={pagar ? 'btn chico' : 'btn sec chico'} to={`/pedidos/${p.idPedido}`}>
                      {pagar ? 'Pagar' : 'Ver'}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {pedidos && pedidos.length === 0 && (
        <div className="vacio-box">
          <h2>Todavía no tienes pedidos</h2>
          <p className="meta">Cuando confirmes una compra aparecerá aquí.</p>
          <Link to="/catalogo" className="btn" style={{ width: 280, marginTop: 12 }}>
            Ver la colección
          </Link>
        </div>
      )}
    </PaginaClienta>
  );
}
