// Piezas que usan todas las paginas: iconos, fotos, cifras y avisos.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ICONOS, PRENDAS } from './iconos.js';
import { urlArchivo } from '../lib/api.js';
import { pesos } from '../lib/formatos.js';

// <Icono nombre="flecha" />
export function Icono({ nombre }) {
  return <span className="ico" dangerouslySetInnerHTML={{ __html: ICONOS[nombre] || '' }} />;
}

// El dibujo de la prenda (sin foto) como <svg>.
export function DibujoPrenda({ categoria }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: PRENDAS[categoria] || PRENDAS.Accesorios }}
    />
  );
}

// <Foto categoria="Vestidos" /> pinta el dibujo; con url pinta la foto.
export function Foto({ categoria, url, children }) {
  return (
    <div className="foto">
      {children}
      {url ? <img src={urlArchivo(url)} alt="" /> : <DibujoPrenda categoria={categoria} />}
    </div>
  );
}

// Para las cifras grandes (TOTAL, reporte): el $ de la letra de titulos
// parece euro, asi que va en un span con la letra normal.
export function PesosGrande({ n }) {
  return (
    <>
      <span className="signo">$</span>
      {pesos(n).slice(1)}
    </>
  );
}

// ---------- Avisos ----------
// const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
// y en la pagina <Avisos aviso={aviso} /> donde iba <div id="avisos">.
// tipo: 'error' (rojo), 'ok' (verde), 'info' (lila) o 'alerta' (amarillo).
export function useAvisos() {
  const [aviso, setAviso] = useState(null);

  const mostrarAviso = useCallback((tipo, titulo, texto) => {
    setAviso({ tipo, titulo, texto, vez: Date.now() });
  }, []);

  const limpiarAvisos = useCallback(() => setAviso(null), []);

  // Para el catch de api(): muestra el error que mando el backend.
  const avisoDeError = useCallback(
    (error) => {
      // Sin estado no vino del backend: es un error del codigo de la pagina.
      if (error.estado === undefined) {
        console.error(error);
        mostrarAviso('error', 'Algo salió mal.', 'Intenta de nuevo.');
        return;
      }
      const titulos = {
        0: 'Sin conexión.',
        400: 'Revisa los datos.',
        404: 'No lo encontramos.',
        409: 'No se pudo completar.',
        503: 'El servicio no está disponible.',
      };
      mostrarAviso('error', titulos[error.estado] || 'Algo salió mal.', error.message);
    },
    [mostrarAviso],
  );

  return { aviso, mostrarAviso, limpiarAvisos, avisoDeError };
}

const ICONO_AVISO = { error: 'alerta', ok: 'ok', info: 'info', alerta: 'reloj' };

export function Avisos({ aviso }) {
  const caja = useRef(null);
  useEffect(() => {
    if (aviso && caja.current) {
      caja.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [aviso]);

  return (
    <div id="avisos" ref={caja}>
      {aviso && (
        <div className={`aviso ${aviso.tipo}`}>
          <Icono nombre={ICONO_AVISO[aviso.tipo]} />
          <div>
            <b>{aviso.titulo}</b>
            {aviso.texto && <p>{aviso.texto}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

// Pone el titulo de la pestana.
export function useTitulo(titulo) {
  useEffect(() => {
    document.title = titulo;
  }, [titulo]);
}
