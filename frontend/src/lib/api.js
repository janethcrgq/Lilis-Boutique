// Llamadas al backend (NestJS). Corre aparte; su direccion sale de VITE_API_URL.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

// ---------- Sesion (C2 Iniciar Sesion) ----------
// Al iniciar sesion el backend da un token firmado; se guarda aqui junto con
// los datos de quien entro: { token, usuario: { idUsuario, nombre, rol, ... } }.
const CLAVE_SESION = 'lb.sesion';
export const EVENTO_SESION_TERMINADA = 'lb:sesion-terminada';

export function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION));
  } catch {
    return null;
  }
}

export function guardarSesion(sesion) {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}

export function borrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
}

// ---------- Llamadas ----------
// api('GET', '/zonas') o api('POST', '/direcciones', { ... }).
// Si datos es un FormData (para subir archivos) se manda tal cual.
// Si hay sesion, va el token en el header Authorization.
// Si el backend responde con error, lanza un Error con:
//   error.estado  codigo HTTP (0 si no hubo conexion)
//   error.error   nombre del error del service, por ejemplo 'FueraDeZonaError'
//   error.message texto para la clienta
export async function api(metodo, url, datos) {
  const sesion = leerSesion();
  const opciones = { method: metodo, headers: {} };
  if (sesion) {
    opciones.headers.Authorization = `Bearer ${sesion.token}`;
  }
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
    // El token ya vencio (o lo cambiaron): se cierra la sesion en la pagina.
    // Menos al iniciar sesion: ahi un 401 son credenciales incorrectas, no un
    // token vencido, y la sesion que ya hubiera se deja como esta.
    const esIniciarSesion = metodo === 'POST' && url === '/sesion';
    if (respuesta.status === 401 && sesion && !esIniciarSesion) {
      borrarSesion();
      window.dispatchEvent(new Event(EVENTO_SESION_TERMINADA));
    }
    const error = new Error(mensaje);
    error.estado = respuesta.status;
    error.error = cuerpo ? cuerpo.error : '';
    throw error;
  }
  return cuerpo;
}

// Las imagenes y comprobantes los sirve el backend en /uploads.
export function urlArchivo(url) {
  if (url && url.startsWith('/')) {
    return API_URL + url;
  }
  return url;
}
