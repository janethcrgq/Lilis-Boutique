// Requerimiento 3.1: el guard del backend respondio 403.
import { Link } from 'react-router-dom';
import { Icono } from '../componentes/Comunes.jsx';

export default function SinPermiso() {
  return (
    <div className="vacio-box">
      <div className="circulo error">
        <Icono nombre="candadoGrande" />
      </div>
      <h1>Solo la Dueña puede administrar el catálogo</h1>
      <p className="meta">Si necesitas cambiar un producto, pídeselo a Ana Lilia.</p>
      <Link className="btn sec" style={{ width: 260 }} to="/panel/pagos">
        Volver al panel
      </Link>
    </div>
  );
}
