// CU Administrar Catalogo de Productos: agregar un producto (pasos 3 a 13)
// o editarlo (flujo 2.2.1). formularioProducto.html?producto=7 es editar.

// Las mismas tallas del enum Tallas de schema.prisma.
const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'T22', 'T22_5', 'T23', 'T23_5', 'T24', 'T24_5', 'T25', 'T25_5', 'T26', 'T26_5', 'T27', 'UNITALLA'];
const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
const MAXIMO_BYTES = 5 * 1024 * 1024;

const ICONO_CANDADO = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10.5" width="14" height="10"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>';

// Error del backend -> campo que se marca.
const CAMPO_DEL_ERROR = {
  NombreInvalidoError: 'nombre',
  DescripcionInvalidaError: 'descripcion',
  PrecioInvalidoError: 'precio',
  CategoriaInvalidaError: 'categoria',
};

const estado = {
  idProducto: null,
  categorias: [],
  // { idVariante?, talla, color, stock, imagenURL, archivo }
  variantes: [],
  nuevaImagen: null, // { imagenURL, archivo } de la fila de agregar
  subiendo: false,
  guardando: false,
};

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('ico-candado').innerHTML = ICONO_CANDADO;
  document.getElementById('ico-info').innerHTML = icono('info');
  document.getElementById('volver').insertAdjacentHTML('afterbegin', icono('atras'));

  document.getElementById('nueva-talla').innerHTML += TALLAS.map((t) => `<option value="${t}">${talla(t)}</option>`).join('');

  ['nombre', 'descripcion', 'precio', 'categoria'].forEach((id) => {
    document.getElementById(id).addEventListener('input', () => {
      quitarError(id);
      pintarPrevia();
    });
  });
  ['talla', 'color', 'stock'].forEach((id) => {
    document.getElementById(`nueva-${id}`).addEventListener('input', () => quitarErrorNueva(id));
  });
  document.getElementById('nueva-imagen').addEventListener('change', (e) => elegirImagenNueva(e.target));
  document.getElementById('btn-agregar-variante').addEventListener('click', agregarVariante);
  document.getElementById('filas-variantes').addEventListener('click', clicEnVariante);
  document.getElementById('filas-variantes').addEventListener('input', cambioEnVariante);
  document.getElementById('filas-variantes').addEventListener('change', (e) => {
    if (e.target.type === 'file') {
      cambiarImagen(e.target);
    }
  });
  document.getElementById('form-producto').addEventListener('submit', (e) => {
    e.preventDefault();
    guardar();
  });
  document.getElementById('selector-personal').addEventListener('change', () => location.reload());

  cargar();
});

// ---------- Carga ----------
async function cargar() {
  const id = Number(parametro('producto'));
  estado.idProducto = Number.isInteger(id) && id > 0 ? id : null;

  let producto = null;
  try {
    estado.categorias = await api('GET', '/boutique/categorias');
    if (estado.idProducto) {
      producto = await api('GET', `/boutique/productos/${estado.idProducto}`);
    }
  } catch (error) {
    if (error.estado === 403) {
      mostrarSinPermiso();
    } else if (error.estado === 404) {
      mostrar('vista-formulario', false);
      mostrar('no-encontrado', true);
    } else {
      avisoDeError(error);
    }
    return;
  }

  document.getElementById('categoria').innerHTML +=
    estado.categorias.map((c) => `<option value="${c.idCategoria}">${escapar(c.nombre)}</option>`).join('');

  if (producto) {
    // Flujo 2.2.1 paso 2: el formulario sale con los datos actuales.
    document.title = `Editar ${producto.nombre} · Lili's Boutique`;
    document.getElementById('titulo').textContent = 'Editar producto';
    document.getElementById('btn-guardar').textContent = 'Guardar cambios';
    document.getElementById('nota-variantes').textContent = 'Puedes editar la existencia, cambiar la imagen, agregar o quitar variantes';
    document.getElementById('nombre').value = producto.nombre;
    document.getElementById('descripcion').value = producto.descripcion || '';
    document.getElementById('precio').value = Number(producto.precio).toFixed(2);
    document.getElementById('categoria').value = String(producto.idCategoria);
    estado.variantes = producto.variantes.map((v) => ({
      idVariante: v.idVariante,
      talla: v.talla,
      color: v.color,
      stock: v.stock,
      imagenURL: v.imagenURL,
      archivo: v.imagenURL ? v.imagenURL.split('/').pop() : '',
    }));
  } else {
    document.title = "Agregar producto · Lili's Boutique";
  }
  pintarVariantes();
  pintarPrevia();
}

// ---------- Vista previa ----------
function categoriaElegida() {
  const id = document.getElementById('categoria').value;
  const c = estado.categorias.find((x) => String(x.idCategoria) === id);
  return c ? c.nombre : '';
}

function pintarPrevia() {
  const nombre = document.getElementById('nombre').value.trim();
  const precio = Number(document.getElementById('precio').value) || 0;
  const conImagen = estado.variantes.find((v) => v.imagenURL);
  const piezas = estado.variantes.reduce((suma, v) => suma + (Number.isInteger(v.stock) ? v.stock : 0), 0);
  const n = estado.variantes.length;

  document.getElementById('previa-foto').innerHTML = foto(categoriaElegida(), conImagen ? conImagen.imagenURL : null);
  document.getElementById('previa-nombre').textContent = nombre || 'Nombre del producto';
  document.getElementById('previa-precio').textContent = `${pesos(precio)} MXN`;
  document.getElementById('previa-resumen').textContent =
    `${n} ${n === 1 ? 'variante' : 'variantes'} · ${piezas} ${piezas === 1 ? 'pieza' : 'piezas'} en existencia`;
}

// ---------- Variantes (pasos 6 a 9) ----------
function pintarVariantes() {
  const vacias = estado.variantes.length === 0;
  mostrar('tabla-variantes', !vacias);
  document.getElementById('filas-variantes').innerHTML = estado.variantes
    .map((v, i) => `
      <tr data-i="${i}">
        <td><span class="miniatura chica">${foto(categoriaElegida(), v.imagenURL)}</span></td>
        <td class="mono">${talla(v.talla)}</td>
        <td><span class="color-celda"><span class="color" style="background:${colorDeMuestra(v.color)}"></span>${escapar(v.color)}</span></td>
        <td><input type="number" min="0" max="9999" step="1" inputmode="numeric" data-stock="${i}" value="${Number.isInteger(v.stock) ? v.stock : ''}" aria-label="Existencia de ${escapar(talla(v.talla))} ${escapar(v.color)}"></td>
        <td class="meta">${v.archivo ? escapar(v.archivo) : 'Sin imagen'}
          <label class="cambiar-imagen">${v.imagenURL ? 'Cambiar' : 'Agregar'}<input type="file" accept="image/jpeg,image/png,image/webp" data-imagen="${i}" hidden></label></td>
        <td><div class="acciones-tabla"><button type="button" class="accion peligro" data-quitar="${i}">Quitar</button></div></td>
      </tr>`)
    .join('');
  pintarPrevia();
}

// Algunos colores comunes para el circulo; los demas salen grises.
function colorDeMuestra(nombre) {
  const colores = {
    negro: '#121212', blanco: '#FFFFFF', rojo: '#B3312C', azul: '#1F3A8A', 'azul marino': '#1B2A4A',
    verde: '#1F6B45', rosa: '#E8A0B8', beige: '#D9C7A7', arena: '#D9C7A7', cafe: '#7A4E2D', 'café': '#7A4E2D',
    gris: '#8C8C8C', morado: '#5B2A86', lila: '#C9C0E0', amarillo: '#E8C547', naranja: '#E07B39', 'champán': '#E8D9B5', champan: '#E8D9B5',
  };
  return colores[nombre.trim().toLowerCase()] || '#D0D0D0';
}

function mismaVariante(a, b) {
  return a.talla === b.talla && a.color.trim().toLowerCase() === b.color.trim().toLowerCase();
}

function agregarVariante() {
  limpiarErrorVariantes();
  const nueva = {
    talla: document.getElementById('nueva-talla').value,
    color: document.getElementById('nueva-color').value.trim(),
    stock: document.getElementById('nueva-stock').value,
  };

  let bien = true;
  if (!nueva.talla) {
    marcarNueva('talla');
    bien = false;
  }
  if (!nueva.color) {
    marcarNueva('color');
    bien = false;
  }
  const stock = Number(nueva.stock);
  if (nueva.stock === '' || !Number.isInteger(stock) || stock < 0 || stock > 9999) {
    marcarNueva('stock');
    bien = false;
  }
  if (!bien) {
    errorVariantes('Captura la talla, el color y la existencia inicial (un número entero de 0 en adelante).');
    return;
  }
  if (estado.subiendo) {
    errorVariantes('Espera a que termine de subir la imagen.');
    return;
  }

  // Flujo 2.2.5: la misma talla y color ya esta en la lista.
  const repetida = estado.variantes.findIndex((v) => mismaVariante(v, nueva));
  if (repetida >= 0) {
    marcarNueva('talla');
    marcarNueva('color');
    pintarVariantes();
    document.querySelector(`tr[data-i="${repetida}"]`).classList.add('repetida');
    errorVariantes(`Ya existe la variante ${talla(nueva.talla)} · ${nueva.color} (fila marcada). Cambia la talla o el color, o edita la existencia de la variante que ya está registrada.`);
    return;
  }

  estado.variantes.push({
    talla: nueva.talla,
    color: nueva.color,
    stock,
    imagenURL: estado.nuevaImagen ? estado.nuevaImagen.imagenURL : null,
    archivo: estado.nuevaImagen ? estado.nuevaImagen.archivo : '',
  });
  limpiarNueva();
  mostrar('sin-variantes', false);
  pintarVariantes();
}

function limpiarNueva() {
  document.getElementById('nueva-talla').value = '';
  document.getElementById('nueva-color').value = '';
  document.getElementById('nueva-stock').value = '';
  document.getElementById('nueva-imagen').value = '';
  estado.nuevaImagen = null;
  pintarImagenNueva('Seleccionar archivo · JPG, PNG o WEBP, máx. 5 MB', false);
}

function clicEnVariante(e) {
  const quitar = e.target.closest('[data-quitar]');
  if (!quitar) {
    return;
  }
  estado.variantes.splice(Number(quitar.dataset.quitar), 1);
  limpiarErrorVariantes();
  pintarVariantes();
}

function cambioEnVariante(e) {
  if (e.target.dataset.stock === undefined) {
    return;
  }
  const v = estado.variantes[Number(e.target.dataset.stock)];
  v.stock = e.target.value === '' ? NaN : Number(e.target.value);
  e.target.classList.remove('con-error');
  pintarPrevia();
}

// ---------- Imagenes (paso 8 y flujo 2.2.6) ----------
// La imagen se sube en cuanto la eligen; la pagina se queda solo con la URL.
async function subirImagen(archivo) {
  if (!TIPOS_IMAGEN.includes(archivo.type)) {
    throw new Error('Archivo no permitido: solo se aceptan imágenes JPG, PNG o WEBP de máximo 5 MB. Selecciona otra imagen.');
  }
  if (archivo.size > MAXIMO_BYTES) {
    throw new Error(`La imagen pesa ${(archivo.size / (1024 * 1024)).toFixed(1)} MB; el máximo es 5 MB. Selecciona otra imagen.`);
  }
  const datos = new FormData();
  datos.append('imagen', archivo);
  estado.subiendo = true;
  try {
    const respuesta = await api('POST', '/boutique/imagenes', datos);
    return respuesta.imagenURL;
  } catch (error) {
    if (error.estado === 413) {
      throw new Error('La imagen pesa más de 5 MB. Selecciona otra imagen.');
    }
    throw error;
  } finally {
    estado.subiendo = false;
  }
}

function pintarImagenNueva(texto, lista) {
  const etiqueta = document.getElementById('nueva-imagen-texto');
  etiqueta.textContent = texto;
  etiqueta.classList.toggle('lista', lista);
}

async function elegirImagenNueva(input) {
  const archivo = input.files[0];
  limpiarErrorVariantes();
  document.getElementById('campo-imagen').classList.remove('error');
  if (!archivo) {
    return;
  }
  pintarImagenNueva(`Subiendo ${archivo.name}…`, false);
  try {
    const imagenURL = await subirImagen(archivo);
    estado.nuevaImagen = { imagenURL, archivo: archivo.name };
    pintarImagenNueva(archivo.name, true);
  } catch (error) {
    estado.nuevaImagen = null;
    input.value = '';
    document.getElementById('campo-imagen').classList.add('error');
    pintarImagenNueva(`${archivo.name} · no se subió`, false);
    errorVariantes(mensajeDeImagen(error));
  }
}

async function cambiarImagen(input) {
  const archivo = input.files[0];
  const v = estado.variantes[Number(input.dataset.imagen)];
  limpiarErrorVariantes();
  if (!archivo || !v) {
    return;
  }
  try {
    v.imagenURL = await subirImagen(archivo);
    v.archivo = archivo.name;
    pintarVariantes();
  } catch (error) {
    input.value = '';
    errorVariantes(mensajeDeImagen(error));
  }
}

function mensajeDeImagen(error) {
  if (error.estado === 403) {
    mostrarSinPermiso();
  }
  if (error.estado === 0) {
    return 'No se pudo subir la imagen porque no hay conexión con el servidor. Intenta de nuevo.';
  }
  return error.message;
}

// ---------- Errores en pantalla ----------
function marcar(id, mensaje) {
  document.getElementById(`campo-${id}`).classList.add('error');
  const ayuda = document.getElementById(`ayuda-${id}`);
  ayuda.textContent = mensaje;
  ayuda.classList.remove('oculto');
}

function quitarError(id) {
  document.getElementById(`campo-${id}`).classList.remove('error');
  mostrar(`ayuda-${id}`, false);
}

function marcarNueva(id) {
  document.getElementById(`campo-${id}`).classList.add('error');
}

function quitarErrorNueva(id) {
  document.getElementById(`campo-${id}`).classList.remove('error');
}

function errorVariantes(mensaje) {
  document.getElementById('error-variantes').textContent = mensaje;
}

function limpiarErrorVariantes() {
  errorVariantes('');
  ['talla', 'color', 'stock'].forEach(quitarErrorNueva);
  document.querySelectorAll('tr.repetida').forEach((tr) => tr.classList.remove('repetida'));
}

function quitarTodosLosErrores() {
  ['nombre', 'descripcion', 'precio', 'categoria'].forEach(quitarError);
  limpiarErrorVariantes();
  mostrar('sin-variantes', false);
  document.querySelectorAll('.tabla-variantes input.con-error').forEach((i) => i.classList.remove('con-error'));
}

// ---------- Paso 11 en el navegador (flujo 2.2.4) ----------
// Las mismas reglas que revisa el backend, para avisar antes de mandar.
// Regresa los datos listos o null si algo esta mal.
function leerFormulario() {
  quitarTodosLosErrores();
  const nombre = document.getElementById('nombre').value.trim();
  const descripcion = document.getElementById('descripcion').value.trim();
  const textoPrecio = document.getElementById('precio').value;
  const precio = Number(textoPrecio);
  const idCategoria = document.getElementById('categoria').value;

  const errores = [];
  if (!nombre) {
    marcar('nombre', 'Escribe el nombre del producto.');
    errores.push('nombre');
  }
  if (!descripcion) {
    marcar('descripcion', 'Escribe la descripción del producto.');
    errores.push('descripcion');
  }
  if (textoPrecio === '' || !(precio > 0)) {
    marcar('precio', 'El precio debe ser mayor a 0.');
    errores.push('precio');
  } else if (precio > 99999.99) {
    marcar('precio', 'El precio no puede ser mayor a $99,999.99.');
    errores.push('precio');
  } else if (Math.abs(precio * 100 - Math.round(precio * 100)) > 1e-6) {
    marcar('precio', 'El precio puede tener máximo 2 decimales.');
    errores.push('precio');
  }
  if (!idCategoria) {
    marcar('categoria', 'Elige una categoría.');
    errores.push('categoria');
  }

  let sinVariantes = false;
  if (estado.variantes.length === 0) {
    sinVariantes = true;
  }
  estado.variantes.forEach((v, i) => {
    if (!Number.isInteger(v.stock) || v.stock < 0 || v.stock > 9999) {
      document.querySelector(`[data-stock="${i}"]`).classList.add('con-error');
      errores.push('existencia');
    }
  });

  // Datos escritos en la fila nueva que no se agregaron.
  const pendiente = document.getElementById('nueva-color').value.trim() || document.getElementById('nueva-talla').value;

  if (errores.length > 0) {
    mostrarAviso('error', 'Revisa los campos marcados.', 'El producto no se guardó. Corrige la información y vuelve a presionar "Guardar".');
    if (errores.includes('existencia')) {
      errorVariantes('La existencia de cada variante debe ser un número entero de 0 en adelante.');
    }
    document.getElementById(`campo-${errores.find((e) => e !== 'existencia') || 'nombre'}`).querySelector('input, select, textarea').focus();
    return null;
  }
  if (sinVariantes) {
    // Flujo 2.2.4 B
    mostrar('sin-variantes', true);
    mostrarAviso('error', 'El producto debe tener al menos una variante.', pendiente
      ? 'Presiona "+ Agregar variante" para agregar la talla y color que capturaste.'
      : 'Agrega una talla, un color, su imagen y la existencia inicial antes de guardar.');
    document.getElementById(pendiente ? 'btn-agregar-variante' : 'nueva-talla').focus();
    return null;
  }
  if (pendiente) {
    errorVariantes('Capturaste una variante en la fila de abajo pero no la agregaste. Presiona "+ Agregar variante" o borra esos datos.');
    mostrarAviso('error', 'Revisa las variantes.', 'Hay una variante capturada que todavía no se agrega.');
    return null;
  }

  return {
    nombre,
    descripcion,
    precio: Math.round(precio * 100) / 100,
    idCategoria: Number(idCategoria),
    variantes: estado.variantes.map((v) => {
      const variante = { talla: v.talla, color: v.color, stock: v.stock, imagenURL: v.imagenURL || null };
      if (v.idVariante) {
        variante.idVariante = v.idVariante;
      }
      return variante;
    }),
  };
}

// ---------- Pasos 10 a 13 y flujo 2.2.1 ----------
async function guardar() {
  if (estado.guardando) {
    return;
  }
  limpiarAvisos();
  if (estado.subiendo) {
    mostrarAviso('info', 'Espera a que termine de subir la imagen.');
    return;
  }
  const datos = leerFormulario();
  if (!datos) {
    return;
  }

  const boton = document.getElementById('btn-guardar');
  const textoBoton = estado.idProducto ? 'Guardar cambios' : 'Guardar producto';
  estado.guardando = true;
  boton.disabled = true;
  boton.textContent = 'Guardando…';

  let producto;
  try {
    producto = estado.idProducto
      ? await api('PUT', `/boutique/productos/${estado.idProducto}`, datos)
      : await api('POST', '/boutique/productos', datos);
  } catch (error) {
    estado.guardando = false;
    boton.disabled = false;
    boton.textContent = textoBoton;
    mostrarErrorAlGuardar(error);
    return;
  }
  const modo = estado.idProducto ? 'actualizado' : 'registrado';
  location.assign(`catalogoProductos.html?guardado=${modo}&producto=${producto.idProducto}`);
}

function mostrarErrorAlGuardar(error) {
  if (error.estado === 403) {
    mostrarSinPermiso();
    return;
  }
  if (error.estado === 404) {
    mostrar('vista-formulario', false);
    mostrar('no-encontrado', true);
    return;
  }
  if (error.estado === 400) {
    // Flujos 2.2.4 y 2.2.5: el backend dice que campo esta mal.
    const campo = CAMPO_DEL_ERROR[error.error];
    if (campo) {
      marcar(campo, error.message);
    } else if (error.error === 'ProductoSinVariantesError') {
      mostrar('sin-variantes', true);
    } else {
      errorVariantes(error.message);
    }
    mostrarAviso('error', 'Revisa los campos marcados.', error.message);
    return;
  }
  if (error.estado === 409) {
    // Una variante que se quiso quitar ya tiene pedidos (2.2.7).
    errorVariantes(error.message);
    mostrarAviso('error', 'No se pudieron guardar los cambios.', error.message);
    return;
  }
  // Flujo 2.2.8: conexion o base de datos. Los datos siguen en el formulario.
  document.getElementById('btn-guardar').textContent = 'Reintentar';
  mostrarAviso('alerta', 'No se pudieron guardar los cambios.',
    'Hubo un problema de conexión con el servidor. Tus datos siguen en el formulario: puedes reintentar o cancelar sin guardar.');
}

function mostrarSinPermiso() {
  mostrar('vista-formulario', false);
  mostrar('sin-permiso', true);
}
