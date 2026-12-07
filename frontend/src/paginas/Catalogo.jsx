// Catalogo y seleccion de productos (pasos 1-2 del CU Realizar Pedido).
// Lee los productos de GET /productos y agrega la prenda (talla + color)
// a la bolsa con POST /carrito/prendas.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { pesos, talla } from '../lib/formatos.js';
import { useSesion } from '../lib/sesion.jsx';
import { Avisos, DibujoPrenda, Foto, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';
import './catalogo.css';

// Color de cada circulito; si no esta aqui sale gris.
const COLORES = {
  Negro: '#1C1C1C',
  Rojo: '#B3312C',
  Blanco: '#FAFAFA',
  Beige: '#D9C7A7',
  Cafe: '#7A4E2D',
};

const FILTROS = ['TODO', 'VESTIDOS', 'BLUSAS', 'CALZADO', 'ACCESORIOS'];

function tallasDe(p) {
  return [...new Set(p.variantes.map((v) => v.talla))];
}

function coloresDe(p) {
  return [...new Set(p.variantes.map((v) => v.color))];
}

function varianteDe(p, tallaElegida, colorElegido) {
  return p.variantes.find((v) => v.talla === tallaElegida && v.color === colorElegido);
}

export default function Catalogo() {
  useTitulo("01 Catálogo - Lili's Boutique");
  const { usuario, actualizarBolsa } = useSesion();
  const navegar = useNavigate();
  const { pathname, search } = useLocation();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [params, setParams] = useSearchParams();
  const filtro = (params.get('categoria') || 'TODO').toUpperCase();

  const [inventario, setInventario] = useState([]);
  // Lo que eligio la clienta en cada tarjeta: { idProducto: { talla, color } }
  const [selecciones, setSelecciones] = useState({});
  const [agregados, setAgregados] = useState({});
  const [toasts, setToasts] = useState([]);
  const relojes = useRef([]);

  useEffect(() => {
    let vigente = true;
    api('GET', '/productos')
      .then((productos) => {
        if (!vigente) return;
        // Si solo hay una talla o un color se deja elegido.
        const inicial = {};
        productos.forEach((p) => {
          const tallas = tallasDe(p);
          const colores = coloresDe(p);
          inicial[p.idProducto] = {
            talla: tallas.length === 1 ? tallas[0] : null,
            color: colores.length === 1 ? colores[0] : null,
          };
        });
        setInventario(productos);
        setSelecciones(inicial);
      })
      .catch((error) => vigente && avisoDeError(error));
    const pendientes = relojes.current;
    return () => {
      vigente = false;
      pendientes.forEach(clearTimeout);
    };
  }, [avisoDeError]);

  function despues(ms, funcion) {
    relojes.current.push(setTimeout(funcion, ms));
  }

  function elegirFiltro(f) {
    setParams(f === 'TODO' ? {} : { categoria: f[0] + f.slice(1).toLowerCase() });
  }

  function seleccionar(idProducto, tipo, valor) {
    setSelecciones((s) => ({ ...s, [idProducto]: { ...s[idProducto], [tipo]: valor } }));
  }

  // ¿Hay alguna variante con existencia para esa talla o color?
  function hayDe(p, tipo, valor) {
    const otro = tipo === 'talla' ? 'color' : 'talla';
    const elegido = selecciones[p.idProducto]?.[otro];
    return p.variantes.some((v) => v[tipo] === valor && (!elegido || v[otro] === elegido) && v.disponibles > 0);
  }

  async function agregarABolsa(producto) {
    limpiarAvisos();
    // Para agregar a la bolsa hay que iniciar sesion; despues regresa aqui.
    if (!usuario) {
      navegar(`/iniciar-sesion?volver=${encodeURIComponent(pathname + search)}`, { state: { pideSesion: true } });
      return;
    }
    if (usuario.rol !== 'CLIENTE') {
      mostrarAviso('info', 'La bolsa es para las clientas.', 'Con la cuenta del personal puedes ver el catálogo, pero no comprar.');
      return;
    }
    const estado = selecciones[producto.idProducto];

    if (!estado.talla || !estado.color) {
      mostrarAviso('error', 'Elige talla y color.', 'Para agregar la prenda a tu bolsa necesitamos las dos cosas.');
      return;
    }
    const variante = varianteDe(producto, estado.talla, estado.color);
    if (!variante || variante.disponibles === 0) {
      mostrarAviso('error', 'Esa combinación está agotada.', 'Prueba con otra talla u otro color.');
      return;
    }

    // Pasos 1-2 del CU: si no hay carrito, el servidor lo crea.
    try {
      await api('POST', '/carrito/prendas', { idVariante: variante.idVariante, cantidad: 1 });
    } catch (error) {
      if (error.error === 'SinExistenciaError') {
        mostrarAviso('alerta', 'Stock máximo alcanzado', error.message);
        return;
      }
      avisoDeError(error);
      return;
    }

    actualizarBolsa();
    const id = Date.now();
    setToasts((t) => [...t, { id, producto, talla: estado.talla, color: estado.color, saliendo: false }]);
    despues(4000, () => setToasts((t) => t.map((x) => (x.id === id ? { ...x, saliendo: true } : x))));
    despues(4300, () => setToasts((t) => t.filter((x) => x.id !== id)));

    setAgregados((a) => ({ ...a, [producto.idProducto]: true }));
    despues(2000, () => setAgregados((a) => ({ ...a, [producto.idProducto]: false })));
  }

  const productos = filtro === 'TODO' ? inventario : inventario.filter((p) => p.categoria.toUpperCase() === filtro);
  const nav = filtro === 'TODO' ? 'Colección' : filtro[0] + filtro.slice(1).toLowerCase();

  return (
    <PaginaClienta nav={nav} clase="pagina-catalogo">
      <Avisos aviso={aviso} />

      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={t.saliendo ? 'toast saliendo' : 'toast'}>
            <div className="foto-toast">
              <DibujoPrenda categoria={t.producto.categoria} />
            </div>
            <div>
              <b>Agregaste a tu bolsa</b>
              <small>
                {t.producto.nombre} · {talla(t.talla)} · {t.color} · 1 pza
              </small>
              <Link to="/bolsa">Ver bolsa y pagar</Link>
            </div>
          </div>
        ))}
      </div>

      <h1>Colección Otoño</h1>
      <p className="sub" style={{ marginBottom: 0 }}>
        Ropa, calzado y accesorios para mujer. Elige talla y color para agregar a tu bolsa.
      </p>

      <div className="filtros">
        {FILTROS.map((f) => (
          <span key={f} className={f === filtro ? 'sel' : undefined} onClick={() => elegirFiltro(f)}>
            {f}
          </span>
        ))}
      </div>

      <div className="catalogo">
        {inventario.length > 0 && productos.length === 0 && <p className="sub">No hay productos en esta categoría.</p>}
        {productos.map((p) => {
          const estado = selecciones[p.idProducto] || {};
          const elegida = varianteDe(p, estado.talla, estado.color);
          const totalProducto = p.variantes.reduce((suma, v) => suma + v.disponibles, 0);
          const disponibles = elegida ? elegida.disponibles : totalProducto;
          let textoExistencia = `${disponibles} disponibles`;
          if (disponibles === 1) textoExistencia = 'Solo queda 1';
          if (disponibles === 0) textoExistencia = 'Agotado';
          // El sello va con el total del producto, aunque ya haya talla y color elegidos.
          const ultimaPieza = totalProducto === 1;
          // La foto del color elegido; si no tiene, la primera que haya.
          const conFoto =
            p.variantes.find((v) => v.imagenURL && v.color === estado.color) || p.variantes.find((v) => v.imagenURL);
          const agregado = agregados[p.idProducto];

          return (
            <article className="tarjeta" key={p.idProducto}>
              <Foto categoria={p.categoria} url={conFoto?.imagenURL}>
                {ultimaPieza && <span className="sello">Última pieza</span>}
              </Foto>
              <h3>{p.nombre}</h3>
              <div className="precio">{pesos(p.precio)} MXN</div>

              <div className="chips">
                {tallasDe(p).map((t) => (
                  <span
                    key={t}
                    className={`chip ${hayDe(p, 'talla', t) ? '' : 'agotado'} ${estado.talla === t ? 'sel' : ''}`}
                    onClick={() => seleccionar(p.idProducto, 'talla', t)}
                  >
                    {talla(t)}
                  </span>
                ))}
              </div>
              <div className="chips">
                {coloresDe(p).map((c) => (
                  <span
                    key={c}
                    className={`color ${hayDe(p, 'color', c) ? '' : 'agotado'} ${estado.color === c ? 'sel' : ''}`}
                    style={{ background: COLORES[c] || '#BDBDBD' }}
                    title={c}
                    onClick={() => seleccionar(p.idProducto, 'color', c)}
                  />
                ))}
                <span className="meta" style={{ marginLeft: 6 }}>
                  {estado.color || 'Elige color'}
                </span>
              </div>

              <p className={`existencia ${disponibles <= 1 ? 'poca' : ''}`}>{textoExistencia}</p>

              <button
                type="button"
                className={agregado ? 'btn ok' : 'btn'}
                onClick={() => agregarABolsa(p)}
                disabled={disponibles === 0}
              >
                {agregado ? '¡Agregado!' : 'Agregar a la bolsa'}
              </button>
            </article>
          );
        })}
      </div>
    </PaginaClienta>
  );
}
