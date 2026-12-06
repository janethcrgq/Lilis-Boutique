// Datos entre paginas (sessionStorage). Claves: lb.reserva, lb.entrega, lb.pago.
export function leer(clave) {
  return JSON.parse(sessionStorage.getItem(clave));
}

export function guardar(clave, valor) {
  sessionStorage.setItem(clave, JSON.stringify(valor));
}

export function borrar(clave) {
  sessionStorage.removeItem(clave);
}
