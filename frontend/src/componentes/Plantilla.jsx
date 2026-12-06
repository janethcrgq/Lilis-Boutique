// Cabecera, pasos 01-04 y pie de todas las paginas (antes public/js/plantilla.js).
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icono } from './Comunes.jsx';
import { CLIENTAS, PERSONAL, useSesion } from '../lib/sesion.jsx';
import { leer } from '../lib/almacen.js';

// ---------- Cabeceras ----------
function CabeceraClienta({ nav }) {
  const { idCliente, cambiarCliente, piezasBolsa, actualizarBolsa } = useSesion();
  const actual = CLIENTAS.find((c) => c.id === idCliente) || CLIENTAS[0];

  useEffect(() => {
    actualizarBolsa();
  }, [actualizarBolsa, idCliente]);

  const menu = ['Colección', 'Vestidos', 'Blusas', 'Calzado', 'Accesorios'];
  return (
    <header className="barra">
      <Link className="logo" to="/catalogo">
        <Icono nombre="mariposa" />
        <span>
          <b>LILI'S</b>
          <small>BOUTIQUE</small>
        </span>
      </Link>
      <nav className="nav">
        {menu.map((n) => (
          <Link
            key={n}
            to={n === 'Colección' ? '/catalogo' : `/catalogo?categoria=${n}`}
            className={n === nav ? 'activo' : undefined}
          >
            {n.toUpperCase()}
          </Link>
        ))}
      </nav>
      <div className="iconos">
        <Icono nombre="buscar" />
        <span className="sesion">
          <i>{actual.nombre[0]}</i>
          <label>
            <small>Entrar como</small>
            <select value={actual.id} onChange={(e) => cambiarCliente(Number(e.target.value))}>
              {CLIENTAS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
        </span>
        <Link className="bolsa-ico" to="/bolsa" title="Bolsa">
          <Icono nombre="bolsa" />
          <span id="contador-bolsa">{piezasBolsa}</span>
        </Link>
      </div>
    </header>
  );
}

// "Catálogo" y "Reportes" solo tienen enlace para la Duena
// (requerimiento 3.1 de Administrar Catalogo y 2.2.5 del reporte de ingresos).
function CabeceraPanel({ nav = 'PAGOS' }) {
  const { idPersonal, cambiarPersonal } = useSesion();
  const actual = PERSONAL.find((p) => p.id === idPersonal) || PERSONAL[0];
  const esDuena = actual.id === 1;

  const opciones = [
    { nombre: 'PEDIDOS' },
    { nombre: 'PAGOS', url: '/panel/pagos' },
    { nombre: 'ENVÍOS' },
    { nombre: 'CATÁLOGO', url: esDuena ? '/panel/catalogo' : undefined },
  ];
  if (esDuena) {
    opciones.push({ nombre: 'REPORTES', url: '/panel/reporte' });
  }

  return (
    <header className="barra">
      <Link className="logo" to="/panel/pagos">
        <Icono nombre="mariposa" />
        <span>
          <b>LILI'S</b>
          <small>BOUTIQUE · PANEL</small>
        </span>
      </Link>
      <nav className="nav">
        {opciones.map((o) =>
          o.url ? (
            <Link key={o.nombre} to={o.url} className={o.nombre === nav ? 'activo' : undefined}>
              {o.nombre}
            </Link>
          ) : (
            <span key={o.nombre}>{o.nombre}</span>
          ),
        )}
      </nav>
      <div className="iconos">
        <span className="sesion">
          <i>{actual.nombre[0]}</i>
          <label>
            <small>Entrar como</small>
            <select value={actual.id} onChange={(e) => cambiarPersonal(Number(e.target.value))}>
              {PERSONAL.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} · {p.rol}
                </option>
              ))}
            </select>
          </label>
        </span>
      </div>
    </header>
  );
}

// ---------- Pasos 01-04 y reserva de 15 minutos ----------
// alVencer: que hacer cuando se acaba el tiempo de la reserva (lb.reserva lo guarda la bolsa).
function Pasos({ paso, alVencer }) {
  const nombres = ['01. Bolsa', '02. Envío', '03. Pago', '04. Confirmación'];
  const [reserva] = useState(() => leer('lb.reserva'));
  const [ahora, setAhora] = useState(() => Date.now());
  const vencida = useRef(false);
  const funcion = useRef(alVencer);
  funcion.current = alVencer;

  useEffect(() => {
    if (!reserva) {
      return undefined;
    }
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, [reserva]);

  let resta = reserva ? Math.max(new Date(reserva.expiraEn).getTime() - ahora, 0) : null;

  useEffect(() => {
    if (resta === 0 && funcion.current && !vencida.current) {
      vencida.current = true;
      funcion.current();
    }
  }, [resta]);

  let reloj;
  if (reserva) {
    const minutos = String(Math.floor(resta / 60000)).padStart(2, '0');
    const segundos = String(Math.floor((resta % 60000) / 1000)).padStart(2, '0');
    reloj = (
      <div id="reloj-reserva" className={resta === 0 ? 'reloj vencida' : 'reloj'}>
        <Icono nombre="reloj" /> PRENDAS APARTADAS POR{' '}
        <b>
          {minutos}:{segundos}
        </b>
      </div>
    );
  } else {
    reloj = (
      <div id="reloj-reserva" className="seguro">
        <Icono nombre="candado" /> PAGO SEGURO
      </div>
    );
  }

  return (
    <div className="pasos">
      <ol>
        {nombres.map((nombre, i) => {
          let clase = '';
          if (i + 1 < paso) {
            clase = 'hecho';
          } else if (i + 1 === paso) {
            clase = 'activo';
          }
          return (
            <li key={nombre} className={clase}>
              <span>{nombre.toUpperCase()}</span>
            </li>
          );
        })}
      </ol>
      {reloj}
    </div>
  );
}

function Pie() {
  return (
    <footer className="pie">
      <b>LILI'S BOUTIQUE</b>
      <nav>
        <Link to="/mis-pedidos">Mis pedidos</Link>
      </nav>
      <span>© 2026 Lili's Boutique · Cd. Obregón, Sonora</span>
    </footer>
  );
}

// ---------- Armado de la pagina ----------
// <PaginaClienta paso={2} nav="Colección" alVencerReserva={...} clase="pagina-pago">
export function PaginaClienta({ paso, nav, alVencerReserva, clase, children }) {
  return (
    <>
      <CabeceraClienta nav={nav} />
      {paso && <Pasos paso={paso} alVencer={alVencerReserva} />}
      <main className={clase}>{children}</main>
      <Pie />
    </>
  );
}

export function PaginaPanel({ nav, children }) {
  return (
    <>
      <CabeceraPanel nav={nav} />
      <main>{children}</main>
      <Pie />
    </>
  );
}
