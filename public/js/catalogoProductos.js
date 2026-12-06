// CU Administrar Catalogo de Productos: la Duena ve el catalogo, lo busca,
// lo filtra por categoria y elimina productos. Agregar y editar estan en
// formularioProducto.html.

const ICONO_CANDADO = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10.5" width="14" height="10"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>';

const estado = {
  categorias: [],
  todos: [],         // el catalogo completo, para el resumen de arriba
  productos: [],     // lo que se ve en la tabla (con busqueda y filtro)
  idCategoria: '',
  texto: '',
  porEliminar: null, // producto de la ventana de confirmacion
  resaltar: null,    // id del producto recien guardado
};

let esperaBusqueda = null;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('ico-candado').innerHTML = ICONO_CANDADO;

  document.getElementById('herramientas').addEventListener('submit', (e) => e.preventDefault());
  document.getElementById('buscar').addEventListener('input', (e) => {
    estado.texto = e.target.value;
    clearTimeout(esperaBusqueda);
    esperaBusqueda = setTimeout(buscar, 300);
  });
  document.getElementById('btn-limpiar').addEventListener('click', limpiarBusqueda);
  document.getElementById('btn-reintentar').addEventListener('click', cargar);
  document.getElementById('filas').addEventListener('click', (e) => {
    const boton = e.target.closest('[data-eliminar]');
    if (boton) {
      pedirConfirmacion(Number(boton.dataset.eliminar));
    }
  });
  document.getElementById('modal-cancelar').addEventListener('click', cerrarModal);
  document.getElementById('modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') {
      cerrarModal();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      cerrarModal();
    }
  });
  // Si cambia quien usa el panel se vuelve a revisar el permiso.
  document.getElementById('selector-personal').addEventListener('change', () => location.reload());

  cargar();
});

// ---------- Paso 2 ----------
async function cargar() {
  limpiarAvisos();
  mostrar('btn-reintentar', false);
  try {
    const [categorias, productos] = await Promise.all([
      api('GET', '/boutique/categorias'),
      api('GET', '/boutique/productos'),
    ]);
    estado.categorias = categorias;
    estado.todos = productos;
  } catch (error) {
    if (error.estado === 403) {
      mostrarSinPermiso();
      return;
    }
    avisoDeError(error);
    mostrar('btn-reintentar', true);
    return;
  }

  pintarFiltros();
  pintarResumen();
  avisoDeGuardado();
  if (estado.texto.trim() || estado.idCategoria) {
    await buscar();
  } else {
    estado.productos = estado.todos;
    pintarTabla();
  }
}

// Al volver del formulario: catalogoProductos.html?guardado=registrado&producto=7
function avisoDeGuardado() {
  const guardado = parametro('guardado');
  if (!guardado) {
    return;
  }
  const id = Number(parametro('producto'));
  const producto = estado.todos.find((p) => p.idProducto === id);
  estado.resaltar = id;
  const titulo = guardado === 'actualizado' ? 'Producto actualizado correctamente.' : 'Producto registrado correctamente.';
  mostrarAviso('ok', titulo, producto ? resumenProducto(producto) : '');
  history.replaceState(null, '', 'catalogoProductos.html');
}

// ---------- Flujo 2.2.3: buscar y filtrar ----------
function pintarFiltros() {
  const botones = [{ idCategoria: '', nombre: 'Todas' }, ...estado.categorias]
    .map((c) => `<button type="button" data-categoria="${c.idCategoria}"${String(c.idCategoria) === String(estado.idCategoria) ? ' class="sel"' : ''}>${escapar(c.nombre)}</button>`)
    .join('');
  const seg = document.getElementById('filtro-categorias');
  seg.innerHTML = botones;
  seg.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => {
      estado.idCategoria = b.dataset.categoria;
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
      buscar();
    });
  });
}

async function buscar() {
  const texto = estado.texto.trim();
  if (!texto && !estado.idCategoria) {
    estado.productos = estado.todos;
    pintarTabla();
    return;
  }
  const filtros = new URLSearchParams();
  if (texto) {
    filtros.set('nombre', texto);
  }
  if (estado.idCategoria) {
    filtros.set('idCategoria', estado.idCategoria);
  }
  try {
    estado.productos = await api('GET', `/boutique/productos?${filtros}`);
  } catch (error) {
    avisoDeError(error);
    return;
  }
  pintarTabla();
}

function limpiarBusqueda() {
  estado.texto = '';
  estado.idCategoria = '';
  document.getElementById('buscar').value = '';
  pintarFiltros();
  estado.productos = estado.todos;
  pintarTabla();
  document.getElementById('buscar').focus();
}

function textoDelFiltro() {
  const partes = [];
  const categoria = estado.categorias.find((c) => String(c.idCategoria) === String(estado.idCategoria));
  if (categoria) {
    partes.push(`Categoría: ${categoria.nombre}`);
  }
  if (estado.texto.trim()) {
    partes.push(`Búsqueda: "${estado.texto.trim()}"`);
  }
  return partes.length ? partes.join(' · ') : 'Ordenados por nombre';
}

// ---------- Tabla y resumen ----------
function piezas(p) {
  return p.variantes.reduce((suma, v) => suma + v.stock, 0);
}

// Lista sin repetidos: ['M', 'S', 'M'] -> 'M, S'
function sinRepetir(valores) {
  return [...new Set(valores)].join(', ');
}

function resumenProducto(p) {
  const n = p.variantes.length;
  return `${p.nombre} · precio ${pesos(p.precio)} · ${n} ${n === 1 ? 'variante' : 'variantes'} · ${piezas(p)} ${piezas(p) === 1 ? 'pieza' : 'piezas'} en existencia`;
}

function miniatura(p, chica) {
  const conImagen = p.variantes.find((v) => v.imagenURL);
  return `<span class="miniatura${chica ? ' chica' : ''}">${foto(p.categoria, conImagen ? conImagen.imagenURL : null)}</span>`;
}

function celdaProducto(p) {
  return `
    <div class="producto-celda">${miniatura(p)}
      <div class="dos-lineas"><b>${escapar(p.nombre)}</b><small>${escapar(p.descripcion)}</small></div>
    </div>`;
}

function celdaExistencia(p) {
  const total = piezas(p);
  if (total === 0) {
    return '<span class="agotado">Agotado</span>';
  }
  const clase = total === 1 ? 'mono existencia-poca' : 'mono';
  return `<span class="${clase}">${total} ${total === 1 ? 'pza' : 'pzas'}</span>`;
}

function pintarResumen() {
  const productos = estado.todos;
  const variantes = productos.reduce((suma, p) => suma + p.variantes.length, 0);
  const total = productos.reduce((suma, p) => suma + piezas(p), 0);
  const agotados = productos.filter((p) => piezas(p) === 0).length;
  const categorias = new Set(productos.map((p) => p.categoria)).size;

  document.getElementById('resumen').textContent =
    `${productos.length} ${productos.length === 1 ? 'producto' : 'productos'} · ${estado.categorias.length} categorías`;
  document.getElementById('kpi-productos').textContent = productos.length;
  document.getElementById('kpi-productos-meta').textContent = `En ${categorias} ${categorias === 1 ? 'categoría' : 'categorías'}`;
  document.getElementById('kpi-variantes').textContent = variantes;
  document.getElementById('kpi-piezas').textContent = total;
  const meta = document.getElementById('kpi-piezas-meta');
  meta.textContent = agotados === 0 ? 'Ningún producto agotado' : `${agotados} ${agotados === 1 ? 'producto agotado' : 'productos agotados'}`;
  meta.style.color = agotados === 0 ? '' : 'var(--color-error)';
}

function pintarTabla() {
  const productos = estado.productos;
  document.getElementById('filtro-texto').textContent = textoDelFiltro();
  mostrar('tabla', productos.length > 0);
  mostrar('sin-resultados', productos.length === 0);

  if (productos.length === 0) {
    const vacio = estado.todos.length === 0 && !estado.texto.trim() && !estado.idCategoria;
    document.getElementById('sin-resultados-texto').textContent = vacio
      ? 'Todavía no hay productos. Usa "+ Agregar producto" para registrar el primero.'
      : 'Prueba con otro nombre o elige otra categoría.';
    mostrar('btn-limpiar', !vacio);
  }

  document.getElementById('filas').innerHTML = productos
    .map((p) => `
      <tr${p.idProducto === estado.resaltar ? ' class="resaltada"' : ''}>
        <td>${celdaProducto(p)}</td>
        <td class="ocultar-movil">${escapar(p.categoria)}</td>
        <td class="mono">${pesos(p.precio)}</td>
        <td class="ocultar-movil"><div class="dos-lineas"><span>${p.variantes.length} ${p.variantes.length === 1 ? 'variante' : 'variantes'}</span>
          <small>${escapar(sinRepetir(p.variantes.map((v) => talla(v.talla))))} · ${escapar(sinRepetir(p.variantes.map((v) => v.color)))}</small></div></td>
        <td>${celdaExistencia(p)}</td>
        <td><div class="acciones-tabla">
          <a class="accion" href="formularioProducto.html?producto=${p.idProducto}">Editar</a>
          <button type="button" class="accion peligro" data-eliminar="${p.idProducto}">Eliminar</button>
        </div></td>
      </tr>`)
    .join('');

  const total = estado.todos.length;
  document.getElementById('conteo').textContent =
    productos.length === total ? `Mostrando ${total} ${total === 1 ? 'producto' : 'productos'}` : `Mostrando ${productos.length} de ${total} productos`;
}

// ---------- Flujo 2.2.2: eliminar ----------
function pedirConfirmacion(idProducto) {
  const p = estado.productos.find((x) => x.idProducto === idProducto);
  if (!p) {
    return;
  }
  estado.porEliminar = p;
  const n = p.variantes.length;
  abrirModal({
    etiqueta: 'Eliminar producto',
    claseEtiqueta: 'peligro',
    titulo: '¿Eliminar este producto?',
    texto: `Se eliminarán el producto y ${n === 1 ? 'su variante' : `sus ${n} variantes`} (talla, color, imagen y existencia). Esta acción no se puede deshacer.`,
    cancelar: 'Cancelar',
    aceptar: 'Sí, eliminar',
    peligro: true,
    alAceptar: eliminar,
  });
}

async function eliminar() {
  const p = estado.porEliminar;
  const aceptar = document.getElementById('modal-aceptar');
  aceptar.disabled = true;
  aceptar.textContent = 'Eliminando…';
  try {
    await api('DELETE', `/boutique/productos/${p.idProducto}`);
  } catch (error) {
    aceptar.disabled = false;
    if (error.estado === 409) {
      avisoConPedidos(p, error.message);
      return;
    }
    cerrarModal();
    if (error.estado === 403) {
      mostrarSinPermiso();
      return;
    }
    if (error.estado === 404) {
      mostrarAviso('info', 'Ese producto ya no existe.', 'Alguien más lo eliminó. Actualizamos el catálogo.');
      await recargarSinAviso();
      return;
    }
    // Flujo 2.2.8: no se borro nada.
    mostrarAviso('alerta', 'No se pudo eliminar el producto.', `${error.message} El catálogo sigue igual; puedes intentarlo de nuevo.`);
    return;
  }
  cerrarModal();
  estado.resaltar = null;
  await recargarSinAviso();
  mostrarAviso('ok', 'Producto eliminado correctamente.', `${p.nombre} ya no aparece en la tienda.`);
}

// Flujo 2.2.7: el backend respondio 409; no se elimino nada.
function avisoConPedidos(p, mensaje) {
  abrirModal({
    etiqueta: 'No se puede eliminar',
    claseEtiqueta: 'alerta',
    titulo: 'Este producto tiene pedidos',
    texto: mensaje,
    cancelar: 'Cerrar',
    aceptar: 'Editar existencia',
    peligro: false,
    alAceptar: () => location.assign(`formularioProducto.html?producto=${p.idProducto}`),
  });
}

async function recargarSinAviso() {
  try {
    estado.todos = await api('GET', '/boutique/productos');
  } catch (error) {
    avisoDeError(error);
    return;
  }
  pintarResumen();
  await buscar();
}

// ---------- Ventana ----------
function abrirModal(o) {
  const p = estado.porEliminar;
  const etiqueta = document.getElementById('modal-etiqueta');
  etiqueta.textContent = o.etiqueta;
  etiqueta.className = `rotulo ${o.claseEtiqueta}`;
  document.getElementById('modal-titulo').textContent = o.titulo;
  document.getElementById('modal-producto').innerHTML = `${miniatura(p)}
    <div class="dos-lineas"><b>${escapar(p.nombre)}</b><small>${escapar(p.categoria)} · ${pesos(p.precio)} · ${p.variantes.length} ${p.variantes.length === 1 ? 'variante' : 'variantes'}</small></div>`;
  document.getElementById('modal-texto').textContent = o.texto;
  document.getElementById('modal-cancelar').textContent = o.cancelar;

  const aceptar = document.getElementById('modal-aceptar');
  aceptar.textContent = o.aceptar;
  aceptar.disabled = false;
  aceptar.classList.toggle('peligro', o.peligro);
  aceptar.onclick = o.alAceptar;

  mostrar('modal', true);
  document.getElementById('modal-cancelar').focus();
}

function cerrarModal() {
  if (document.getElementById('modal').classList.contains('oculto')) {
    return;
  }
  mostrar('modal', false);
  estado.porEliminar = null;
}

// ---------- Requerimiento 3.1 ----------
function mostrarSinPermiso() {
  mostrar('vista-catalogo', false);
  mostrar('sin-permiso', true);
}
