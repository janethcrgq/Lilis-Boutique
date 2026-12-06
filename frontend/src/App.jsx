import { Fragment } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { useSesion } from './lib/sesion.jsx';
import Catalogo from './paginas/Catalogo.jsx';
import Bolsa from './paginas/Bolsa.jsx';
import Entrega from './paginas/Entrega.jsx';
import MetodoPago from './paginas/MetodoPago.jsx';
import Confirmacion from './paginas/Confirmacion.jsx';
import EstadoPedido from './paginas/EstadoPedido.jsx';
import MisPedidos from './paginas/MisPedidos.jsx';
import PanelPagos from './paginas/PanelPagos.jsx';
import ReporteIngresos from './paginas/ReporteIngresos.jsx';
import CatalogoProductos from './paginas/CatalogoProductos.jsx';
import FormularioProducto from './paginas/FormularioProducto.jsx';

// Al cambiar en "Entrar como" la pagina vuelve a empezar, como si se recargara.
function DeClienta({ children }) {
  const { idCliente } = useSesion();
  return <Fragment key={idCliente}>{children}</Fragment>;
}

function DePersonal({ children }) {
  const { idPersonal } = useSesion();
  return <Fragment key={idPersonal}>{children}</Fragment>;
}

// Agregar y editar usan el mismo formulario; cada producto empieza limpio.
function RutaFormulario() {
  const { idProducto } = useParams();
  return <FormularioProducto key={idProducto || 'nuevo'} idProducto={idProducto ? Number(idProducto) : null} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/catalogo" replace />} />

      {/* Clientas: proceso de compra (CU Realizar Pedido) */}
      <Route path="/catalogo" element={<DeClienta><Catalogo /></DeClienta>} />
      <Route path="/bolsa" element={<DeClienta><Bolsa /></DeClienta>} />
      <Route path="/entrega" element={<DeClienta><Entrega /></DeClienta>} />
      <Route path="/pago" element={<DeClienta><MetodoPago /></DeClienta>} />
      <Route path="/confirmacion" element={<DeClienta><Confirmacion /></DeClienta>} />
      <Route path="/pedidos/:idPedido" element={<DeClienta><EstadoPedido /></DeClienta>} />
      <Route path="/mis-pedidos" element={<DeClienta><MisPedidos /></DeClienta>} />

      {/* Panel de la Duena y la Vendedora */}
      <Route path="/panel" element={<Navigate to="/panel/pagos" replace />} />
      <Route path="/panel/pagos" element={<DePersonal><PanelPagos /></DePersonal>} />
      <Route path="/panel/reporte" element={<DePersonal><ReporteIngresos /></DePersonal>} />
      <Route path="/panel/catalogo" element={<DePersonal><CatalogoProductos /></DePersonal>} />
      <Route path="/panel/productos/nuevo" element={<DePersonal><RutaFormulario /></DePersonal>} />
      <Route path="/panel/productos/:idProducto" element={<DePersonal><RutaFormulario /></DePersonal>} />

      <Route path="*" element={<Navigate to="/catalogo" replace />} />
    </Routes>
  );
}
