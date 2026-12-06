// Lista corta de prendas del lado derecho (Entrega, Pago, Confirmacion y Estado del pedido).
import { pesos, talla } from '../lib/formatos.js';
import { Foto } from './Comunes.jsx';

export function MiniPrendas({ prendas }) {
  return prendas.map((p, i) => (
    <div className="mini" key={p.idDetallePedido ?? i}>
      <Foto categoria={p.categoria} url={p.imagenURL} />
      <div>
        <b>{p.nombre}</b>
        <span className="meta">
          {talla(p.talla)} · {p.color} · Cant: {p.cantidad}
        </span>
      </div>
      <span className="precio">{pesos(p.precioUnitario * p.cantidad)}</span>
    </div>
  ));
}
