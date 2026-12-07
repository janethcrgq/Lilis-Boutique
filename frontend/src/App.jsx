import { Fragment } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { esPersonal, inicioDe, useSesion } from './lib/sesion.jsx';
import IniciarSesion from './paginas/IniciarSesion.jsx';
import Catalogo from './paginas/Catalogo.jsx';
import Bolsa from './paginas/Bolsa.jsx';
import Entrega from './paginas/Entrega.jsx';
import MetodoPago from './paginas/MetodoPago.jsx';
import Confirmacion from './paginas/Confirmacion.jsx';
import EstadoPedido from './paginas/EstadoPedido.jsx';
import MisPedidos from './paginas/MisPedidos.jsx';
import PanelPagos from './paginas/PanelPagos.jsx';
import PanelPedidos from './paginas/PanelPedidos.jsx';
import DetallePedidoPanel from './paginas/DetallePedidoPanel.jsx';
import ReporteIngresos from './paginas/ReporteIngresos.jsx';
import CatalogoProductos from './paginas/CatalogoProductos.jsx';
import FormularioProducto from './paginas/FormularioProducto.jsx';

// Pide iniciar sesion antes de entrar. para="clienta" es el proceso de compra
// y para="personal" el panel (Duena o Vendedora).
// Cuando cambia quien tiene la sesion, la pagina vuelve a empezar.
function ConSesion({ para, children }) {
  const { usuario } = useSesion();
  const { pathname, search } = useLocation();

  if (!usuario) {
    return (
      <Navigate to={`/iniciar-sesion?volver=${encodeURIComponent(pathname + search)}`} state={{ pideSesion: true }} replace />
    );
  }
  const sirve = para === 'personal' ? esPersonal(usuario) : usuario.rol === 'CLIENTE';
  if (!sirve) {
    return <Navigate to={inicioDe(usuario)} replace />;
  }
  return <Fragment key={usuario.idUsuario}>{children}</Fragment>;
}

// El catalogo se ve sin sesion; tambien vuelve a empezar si cambia quien entro.
function Publica({ children }) {
  const { usuario } = useSesion();
  return <Fragment key={usuario ? usuario.idUsuario : 'nadie'}>{children}</Fragment>;
}

// Cada pedido del panel empieza limpio (sin la ventana ni avisos del anterior).
function RutaDetallePedido() {
  const { idPedido } = useParams();
  return <DetallePedidoPanel key={idPedido} idPedido={Number(idPedido)} />;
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
      <Route path="/iniciar-sesion" element={<IniciarSesion />} />

      {/* Clientas: proceso de compra (CU Realizar Pedido) */}
      <Route path="/catalogo" element={<Publica><Catalogo /></Publica>} />
      <Route path="/bolsa" element={<ConSesion para="clienta"><Bolsa /></ConSesion>} />
      <Route path="/entrega" element={<ConSesion para="clienta"><Entrega /></ConSesion>} />
      <Route path="/pago" element={<ConSesion para="clienta"><MetodoPago /></ConSesion>} />
      <Route path="/confirmacion" element={<ConSesion para="clienta"><Confirmacion /></ConSesion>} />
      <Route path="/pedidos/:idPedido" element={<ConSesion para="clienta"><EstadoPedido /></ConSesion>} />
      <Route path="/mis-pedidos" element={<ConSesion para="clienta"><MisPedidos /></ConSesion>} />

      {/* Panel de la Duena y la Vendedora */}
      <Route path="/panel" element={<Navigate to="/panel/pagos" replace />} />
      <Route path="/panel/pedidos" element={<ConSesion para="personal"><PanelPedidos /></ConSesion>} />
      <Route path="/panel/pedidos/:idPedido" element={<ConSesion para="personal"><RutaDetallePedido /></ConSesion>} />
      <Route path="/panel/pagos" element={<ConSesion para="personal"><PanelPagos /></ConSesion>} />
      <Route path="/panel/reporte" element={<ConSesion para="personal"><ReporteIngresos /></ConSesion>} />
      <Route path="/panel/catalogo" element={<ConSesion para="personal"><CatalogoProductos /></ConSesion>} />
      <Route path="/panel/productos/nuevo" element={<ConSesion para="personal"><RutaFormulario /></ConSesion>} />
      <Route path="/panel/productos/:idProducto" element={<ConSesion para="personal"><RutaFormulario /></ConSesion>} />

      <Route path="*" element={<Navigate to="/catalogo" replace />} />
    </Routes>
  );
}
