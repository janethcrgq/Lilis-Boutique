// C2 Iniciar Sesion: la clienta o el personal entra con su correo y contrasenia.
// /iniciar-sesion?volver=/bolsa regresa a donde iba despues de entrar.
// state.pideSesion: llego porque la pantalla o la accion pedian sesion (2.2.1),
// no porque eligio "Iniciar sesión" en la cabecera.
import { useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { inicioDe, useSesion } from '../lib/sesion.jsx';
import { Avisos, Icono, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaClienta } from '../componentes/Plantilla.jsx';

// Solo se regresa a rutas de esta pagina (nunca a otro sitio).
function destinoSeguro(volver) {
  return volver && volver.startsWith('/') && !volver.startsWith('//') ? volver : null;
}

export default function IniciarSesion() {
  useTitulo("Iniciar sesión · Lili's Boutique");
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const { usuario, iniciarSesion } = useSesion();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [correo, setCorreo] = useState('');
  const [contrasenia, setContrasenia] = useState('');
  const [verContrasenia, setVerContrasenia] = useState(false);
  const [errores, setErrores] = useState({});
  const [entrando, setEntrando] = useState(false);
  const campoCorreo = useRef(null);
  const campoContrasenia = useRef(null);
  const volver = destinoSeguro(params.get('volver'));
  const pideSesion = Boolean(useLocation().state?.pideSesion);

  // Si ya tiene sesion no tiene caso ver esta pantalla.
  if (usuario && !entrando) {
    return <Navigate to={volver || inicioDe(usuario)} replace />;
  }

  async function entrar(e) {
    e.preventDefault();
    limpiarAvisos();
    const nuevos = {};
    if (!correo.trim()) {
      nuevos.correo = 'Escribe tu correo.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      nuevos.correo = 'Escribe un correo válido.';
    }
    if (!contrasenia) {
      nuevos.contrasenia = 'Escribe tu contraseña.';
    }
    setErrores(nuevos);
    if (nuevos.correo || nuevos.contrasenia) {
      (nuevos.correo ? campoCorreo : campoContrasenia).current.focus();
      return;
    }

    setEntrando(true);
    let quien;
    try {
      quien = await iniciarSesion(correo.trim(), contrasenia);
    } catch (error) {
      setEntrando(false);
      if (error.estado === 401) {
        mostrarAviso('error', 'No pudimos iniciar tu sesión.', error.message);
        setContrasenia('');
        campoContrasenia.current.focus();
        return;
      }
      avisoDeError(error);
      return;
    }
    // La clienta no entra al panel ni el personal al proceso de compra.
    const esPanel = volver && volver.startsWith('/panel');
    const sirve = volver && (quien.rol === 'CLIENTE' ? !esPanel : esPanel);
    navegar(sirve ? volver : inicioDe(quien), { replace: true });
  }

  return (
    <PaginaClienta>
      <div className="inicio-sesion">
        <h1>Iniciar sesión</h1>
        <p className="sub">
          {pideSesion ? 'Para continuar entra con tu cuenta.' : 'Entra con tu correo y contraseña para comprar y ver tus pedidos.'}
        </p>
        <Avisos aviso={aviso} />

        <form className="caja" noValidate onSubmit={entrar}>
          <div className={errores.correo ? 'campo error' : 'campo'}>
            <label htmlFor="correo">Correo</label>
            <input
              id="correo"
              ref={campoCorreo}
              type="email"
              autoComplete="username"
              maxLength={150}
              autoFocus
              value={correo}
              onChange={(e) => {
                setCorreo(e.target.value);
                setErrores((x) => ({ ...x, correo: '' }));
              }}
            />
            {errores.correo && <p className="ayuda">{errores.correo}</p>}
          </div>
          <div className={errores.contrasenia ? 'campo error' : 'campo'}>
            <label htmlFor="contrasenia">Contraseña</label>
            <div className="ver-contrasenia">
              <input
                id="contrasenia"
                ref={campoContrasenia}
                type={verContrasenia ? 'text' : 'password'}
                autoComplete="current-password"
                maxLength={200}
                value={contrasenia}
                onChange={(e) => {
                  setContrasenia(e.target.value);
                  setErrores((x) => ({ ...x, contrasenia: '' }));
                }}
              />
              <button type="button" onClick={() => setVerContrasenia((v) => !v)}>
                {verContrasenia ? 'Ocultar' : 'Ver'}
              </button>
            </div>
            {errores.contrasenia && <p className="ayuda">{errores.contrasenia}</p>}
          </div>
          <button type="submit" className="btn" disabled={entrando}>
            {entrando ? 'Entrando…' : 'Entrar'} <Icono nombre="flecha" />
          </button>
        </form>
        <p className="meta centro">El personal de la boutique entra aquí mismo y pasa a su panel.</p>
      </div>
    </PaginaClienta>
  );
}
