// Quien inicio sesion (clienta o personal) y las piezas de su bolsa.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, borrarSesion, EVENTO_SESION_TERMINADA, guardarSesion, leerSesion } from './api.js';
import { borrar } from './almacen.js';

export const NOMBRES_ROL = { CLIENTE: 'Clienta', DUENA: 'Dueña', VENDEDORA: 'Vendedora' };

export function esPersonal(usuario) {
  return Boolean(usuario) && (usuario.rol === 'DUENA' || usuario.rol === 'VENDEDORA');
}

// A donde va cada quien al entrar.
export function inicioDe(usuario) {
  return esPersonal(usuario) ? '/panel/pagos' : '/catalogo';
}

// Lo que llevaba la compra en curso; no debe pasar a la siguiente persona.
function borrarCompraEnCurso() {
  borrar('lb.reserva');
  borrar('lb.entrega');
  borrar('lb.pago');
}

const Sesion = createContext(null);

export function SesionProvider({ children }) {
  const [usuario, setUsuario] = useState(() => leerSesion()?.usuario ?? null);
  const [piezasBolsa, setPiezasBolsa] = useState(0);

  // Al abrir la pagina se revisa que el token guardado siga sirviendo.
  useEffect(() => {
    if (!leerSesion()) return;
    api('GET', '/sesion').then(
      (datos) => {
        const sesion = leerSesion();
        if (sesion) {
          guardarSesion({ ...sesion, usuario: datos });
          setUsuario(datos);
        }
      },
      () => {
        // Si fue 401, api() ya cerro la sesion; si no hubo conexion se deja.
      },
    );
  }, []);

  // api() avisa cuando el backend dijo que el token ya no sirve.
  useEffect(() => {
    function terminada() {
      borrarCompraEnCurso();
      setUsuario(null);
      setPiezasBolsa(0);
    }
    window.addEventListener(EVENTO_SESION_TERMINADA, terminada);
    return () => window.removeEventListener(EVENTO_SESION_TERMINADA, terminada);
  }, []);

  const iniciarSesion = useCallback(async (correo, contrasenia) => {
    const datos = await api('POST', '/sesion', { correo, contrasenia });
    borrarCompraEnCurso();
    guardarSesion(datos);
    setUsuario(datos.usuario);
    return datos.usuario;
  }, []);

  // El token no se guarda en el backend: cerrar sesion es olvidarlo aqui.
  const cerrarSesion = useCallback(() => {
    borrarSesion();
    borrarCompraEnCurso();
    setUsuario(null);
    setPiezasBolsa(0);
  }, []);

  // Cuenta las prendas del icono de la bolsa. Llamarla despues de cambiar el carrito.
  const actualizarBolsa = useCallback(async () => {
    if (leerSesion()?.usuario?.rol !== 'CLIENTE') {
      setPiezasBolsa(0);
      return;
    }
    let piezas = 0;
    try {
      const carrito = await api('GET', '/carrito');
      if (carrito) {
        carrito.detalles.forEach((d) => (piezas += d.cantidad));
      }
    } catch {
      // Si no se pudo leer el carrito se queda en 0.
    }
    setPiezasBolsa(piezas);
  }, []);

  const valor = { usuario, iniciarSesion, cerrarSesion, piezasBolsa, actualizarBolsa };
  return <Sesion.Provider value={valor}>{children}</Sesion.Provider>;
}

export function useSesion() {
  return useContext(Sesion);
}
