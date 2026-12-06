// Quien esta usando la pagina (clienta o personal) y las piezas de la bolsa.
import { createContext, useCallback, useContext, useState } from 'react';
import { api, idCliente, idPersonal } from './api.js';
import { borrar } from './almacen.js';

export const CLIENTAS = [
  { id: 3, nombre: 'María López' },
  { id: 4, nombre: 'Sofía Ramírez' },
  { id: 5, nombre: 'Daniela Torres' },
];

export const PERSONAL = [
  { id: 1, nombre: 'Ana Lilia Hermosillo', rol: 'Dueña' },
  { id: 2, nombre: 'Liliana Valdez', rol: 'Vendedora' },
];

const Sesion = createContext(null);

export function SesionProvider({ children }) {
  const [cliente, setCliente] = useState(idCliente);
  const [personal, setPersonal] = useState(idPersonal);
  const [piezasBolsa, setPiezasBolsa] = useState(0);

  // Cambiar de clienta borra lo que llevaba la anterior.
  const cambiarCliente = useCallback((id) => {
    localStorage.setItem('lb.idCliente', String(id));
    borrar('lb.reserva');
    borrar('lb.entrega');
    borrar('lb.pago');
    setCliente(id);
  }, []);

  const cambiarPersonal = useCallback((id) => {
    localStorage.setItem('lb.idPersonal', String(id));
    setPersonal(id);
  }, []);

  // Cuenta las prendas del icono de la bolsa. Llamarla despues de cambiar el carrito.
  const actualizarBolsa = useCallback(async () => {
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

  const valor = {
    idCliente: cliente,
    idPersonal: personal,
    cambiarCliente,
    cambiarPersonal,
    piezasBolsa,
    actualizarBolsa,
  };
  return <Sesion.Provider value={valor}>{children}</Sesion.Provider>;
}

export function useSesion() {
  return useContext(Sesion);
}
