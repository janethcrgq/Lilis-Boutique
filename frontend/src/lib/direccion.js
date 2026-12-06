// Revisa la direccion nueva de la pantalla de Entrega (BUG-02: mensajes por campo).
// valores: { calle, numero, colonia, zona, referencias } como vienen de los campos.
// zonas: las de GET /zonas.
// Regresa { errores, primero, datos }:
//   errores  mensaje de cada campo obligatorio ('' si esta bien)
//   primero  el primer campo con error (para enfocarlo) o null
//   datos    lo que se manda a POST /direcciones, o null si falta algo
export const CAMPOS_DIRECCION = ['calle', 'numero', 'colonia', 'zona'];

export function validarDireccion(valores, zonas) {
  const valor = (id) => (valores[id] || '').trim();
  const errores = {};
  let primero = null;

  CAMPOS_DIRECCION.forEach((id) => {
    let mensaje = '';
    if (!valor(id)) {
      mensaje = 'Este campo es requerido';
    } else if (id === 'zona' && !zonas.some((z) => z.idZona === Number(valor(id)))) {
      mensaje = 'Elige una zona de envío válida';
    }
    errores[id] = mensaje;
    if (mensaje && !primero) {
      primero = id;
    }
  });

  if (primero) {
    return { errores, primero, datos: null };
  }

  const datos = {
    idZona: Number(valor('zona')),
    calle: valor('calle'),
    numeroCasa: valor('numero'),
    colonia: valor('colonia'),
  };
  if (valor('referencias')) {
    datos.referencias = valor('referencias');
  }
  return { errores, primero, datos };
}
