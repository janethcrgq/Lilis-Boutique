// Llamadas al backend (NestJS). Corre aparte; su direccion sale de VITE_API_URL.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

// ---------- Sesion de prueba ----------
// Mientras no existe Iniciar Sesion (C2), la clienta se elige en "Entrar como".
// Despues de "npm run seed": Maria 3, Sofia 4, Daniela 5.
export function idCliente() {
  return Number(localStorage.getItem('lb.idCliente')) || 3;
}

// Quien usa el panel (Duena 1 o Vendedora 2). Se guarda aparte de la clienta.
export function idPersonal() {
  return Number(localStorage.getItem('lb.idPersonal')) || 1;
}

// Si el backend responde con error, lanza un Error con:
//   error.estado  codigo HTTP (0 si no hubo conexion)
//   error.error   nombre del error del service, por ejemplo 'FueraDeZonaError'
//   error.message texto para la clienta
async function llamar(id, metodo, url, datos) {
  // El backend sabe quien es por el header x-id-cliente.
  const opciones = { method: metodo, headers: { 'x-id-cliente': String(id) } };
  if (datos instanceof FormData) {
    opciones.body = datos;
  } else if (datos) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(datos);
  }

  let respuesta;
  try {
    respuesta = await fetch(API_URL + url, opciones);
  } catch {
    const error = new Error('No pudimos conectar con el servidor. Revisa que esté encendido.');
    error.estado = 0;
    throw error;
  }

  const texto = await respuesta.text();
  const cuerpo = texto ? JSON.parse(texto) : null;

  if (!respuesta.ok) {
    let mensaje = cuerpo ? cuerpo.message : 'Algo salió mal.';
    // El ValidationPipe manda una lista de mensajes.
    if (Array.isArray(mensaje)) {
      mensaje = mensaje.join('. ');
    }
    const error = new Error(mensaje);
    error.estado = respuesta.status;
    error.error = cuerpo ? cuerpo.error : '';
    throw error;
  }
  return cuerpo;
}

// Paginas de la clienta: api('GET', '/zonas') o api('POST', '/direcciones', { ... }).
// Si datos es un FormData (para subir archivos) se manda tal cual.
export function api(metodo, url, datos) {
  return llamar(idCliente(), metodo, url, datos);
}

// Paginas del panel: va el id de quien lo usa (Duena o Vendedora), no el de la clienta.
export function apiPanel(metodo, url, datos) {
  return llamar(idPersonal(), metodo, url, datos);
}

// Las imagenes y comprobantes los sirve el backend en /uploads.
export function urlArchivo(url) {
  if (url && url.startsWith('/')) {
    return API_URL + url;
  }
  return url;
}
