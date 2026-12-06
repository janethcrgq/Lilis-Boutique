// CU Administrar Catalogo de Productos: agregar un producto (pasos 3 a 13)
// o editarlo (flujo 2.2.1). /panel/productos/nuevo o /panel/productos/7.
// Errores: 09-I a 09-M del prototipo.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiPanel } from '../lib/api.js';
import { pesos, talla } from '../lib/formatos.js';
import { Avisos, Foto, Icono, useAvisos, useTitulo } from '../componentes/Comunes.jsx';
import { PaginaPanel } from '../componentes/Plantilla.jsx';
import SinPermiso from './SinPermiso.jsx';

// Las mismas tallas del enum Tallas de schema.prisma.
const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'T22', 'T22_5', 'T23', 'T23_5', 'T24', 'T24_5', 'T25', 'T25_5', 'T26', 'T26_5', 'T27', 'UNITALLA'];
const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
const MAXIMO_BYTES = 5 * 1024 * 1024;
const TEXTO_IMAGEN = 'Seleccionar archivo · JPG, PNG o WEBP, máx. 5 MB';

// Error del backend -> campo que se marca.
const CAMPO_DEL_ERROR = {
  NombreInvalidoError: 'nombre',
  DescripcionInvalidaError: 'descripcion',
  PrecioInvalidoError: 'precio',
  CategoriaInvalidaError: 'categoria',
};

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

export default function FormularioProducto({ idProducto }) {
  const navegar = useNavigate();
  const { aviso, mostrarAviso, limpiarAvisos, avisoDeError } = useAvisos();
  const [vista, setVista] = useState('formulario'); // o 'sin-permiso' o 'no-encontrado'
  const [nombreOriginal, setNombreOriginal] = useState('');
  const [categorias, setCategorias] = useState([]);
  const [datos, setDatos] = useState({ nombre: '', descripcion: '', precio: '', categoria: '' });
  const [errores, setErrores] = useState({});
  // { idVariante?, talla, color, stock, imagenURL, archivo }
  const [variantes, setVariantes] = useState([]);
  const [nueva, setNueva] = useState({ talla: '', color: '', stock: '' });
  const [erroresNueva, setErroresNueva] = useState({});
  const [nuevaImagen, setNuevaImagen] = useState(null); // { imagenURL, archivo } de la fila de agregar
  const [textoImagen, setTextoImagen] = useState({ texto: TEXTO_IMAGEN, lista: false });
  const [errorVariantes, setErrorVariantes] = useState('');
  const [repetida, setRepetida] = useState(null);
  const [stockConError, setStockConError] = useState([]);
  const [sinVariantes, setSinVariantes] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [reintentar, setReintentar] = useState(false);
  const subiendo = useRef(false);
  const campos = useRef({});
  const entradaImagen = useRef(null);
  const botonAgregar = useRef(null);

  useTitulo(idProducto ? `Editar ${nombreOriginal} · Lili's Boutique` : "Agregar producto · Lili's Boutique");

  // ---------- Carga ----------
  useEffect(() => {
    let vigente = true;
    async function cargar() {
      let leidas;
      let producto = null;
      try {
        leidas = await apiPanel('GET', '/boutique/categorias');
        if (idProducto) {
          producto = await apiPanel('GET', `/boutique/productos/${idProducto}`);
        }
      } catch (error) {
        if (!vigente) return;
        if (error.estado === 403) {
          setVista('sin-permiso');
        } else if (error.estado === 404) {
          setVista('no-encontrado');
        } else {
          avisoDeError(error);
        }
        return;
      }
      if (!vigente) return;
      setCategorias(leidas);
      if (producto) {
        // Flujo 2.2.1 paso 2: el formulario sale con los datos actuales.
        setNombreOriginal(producto.nombre);
        setDatos({
          nombre: producto.nombre,
          descripcion: producto.descripcion || '',
          precio: Number(producto.precio).toFixed(2),
          categoria: String(producto.idCategoria),
        });
        setVariantes(
          producto.variantes.map((v) => ({
            idVariante: v.idVariante,
            talla: v.talla,
            color: v.color,
            stock: v.stock,
            imagenURL: v.imagenURL,
            archivo: v.imagenURL ? v.imagenURL.split('/').pop() : '',
          })),
        );
      }
    }
    cargar();
    return () => {
      vigente = false;
    };
  }, [idProducto, avisoDeError]);

  const categoria = categorias.find((c) => String(c.idCategoria) === datos.categoria);
  const nombreCategoria = categoria ? categoria.nombre : '';

  function cambiarDato(campo, valor) {
    setDatos((d) => ({ ...d, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: '' }));
  }

  function cambiarNueva(campo, valor) {
    setNueva((n) => ({ ...n, [campo]: valor }));
    setErroresNueva((e) => ({ ...e, [campo]: false }));
  }

  function limpiarErrorVariantes() {
    setErrorVariantes('');
    setErroresNueva({});
    setRepetida(null);
  }

  // ---------- Variantes (pasos 6 a 9) ----------
  function agregarVariante() {
    limpiarErrorVariantes();
    const color = nueva.color.trim();
    const stock = Number(nueva.stock);
    const malos = {
      talla: !nueva.talla,
      color: !color,
      stock: nueva.stock === '' || !Number.isInteger(stock) || stock < 0 || stock > 9999,
    };
    if (malos.talla || malos.color || malos.stock) {
      setErroresNueva(malos);
      setErrorVariantes('Captura la talla, el color y la existencia inicial (un número entero de 0 en adelante).');
      return;
    }
    if (subiendo.current) {
      setErrorVariantes('Espera a que termine de subir la imagen.');
      return;
    }

    // Flujo 2.2.5: la misma talla y color ya esta en la lista.
    const indice = variantes.findIndex((v) => mismaVariante(v, { talla: nueva.talla, color }));
    if (indice >= 0) {
      setErroresNueva({ talla: true, color: true });
      setRepetida(indice);
      setErrorVariantes(
        `Ya existe la variante ${talla(nueva.talla)} · ${color} (fila marcada). Cambia la talla o el color, o edita la existencia de la variante que ya está registrada.`,
      );
      return;
    }

    setVariantes((vs) => [
      ...vs,
      {
        talla: nueva.talla,
        color,
        stock,
        imagenURL: nuevaImagen ? nuevaImagen.imagenURL : null,
        archivo: nuevaImagen ? nuevaImagen.archivo : '',
      },
    ]);
    setNueva({ talla: '', color: '', stock: '' });
    setNuevaImagen(null);
    if (entradaImagen.current) entradaImagen.current.value = '';
    setTextoImagen({ texto: TEXTO_IMAGEN, lista: false });
    setSinVariantes(false);
  }

  function quitarVariante(i) {
    setVariantes((vs) => vs.filter((_, j) => j !== i));
    setStockConError([]);
    limpiarErrorVariantes();
  }

  function cambiarStock(i, valor) {
    setVariantes((vs) => vs.map((v, j) => (j === i ? { ...v, stock: valor === '' ? NaN : Number(valor) } : v)));
    setStockConError((s) => s.filter((j) => j !== i));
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
    const formulario = new FormData();
    formulario.append('imagen', archivo);
    subiendo.current = true;
    try {
      const respuesta = await apiPanel('POST', '/boutique/imagenes', formulario);
      return respuesta.imagenURL;
    } catch (error) {
      if (error.estado === 413) {
        throw new Error('La imagen pesa más de 5 MB. Selecciona otra imagen.');
      }
      throw error;
    } finally {
      subiendo.current = false;
    }
  }

  function mensajeDeImagen(error) {
    if (error.estado === 403) {
      setVista('sin-permiso');
    }
    if (error.estado === 0) {
      return 'No se pudo subir la imagen porque no hay conexión con el servidor. Intenta de nuevo.';
    }
    return error.message;
  }

  async function elegirImagenNueva(input) {
    const archivo = input.files[0];
    limpiarErrorVariantes();
    if (!archivo) return;
    setTextoImagen({ texto: `Subiendo ${archivo.name}…`, lista: false });
    try {
      const imagenURL = await subirImagen(archivo);
      setNuevaImagen({ imagenURL, archivo: archivo.name });
      setTextoImagen({ texto: archivo.name, lista: true });
    } catch (error) {
      setNuevaImagen(null);
      input.value = '';
      setErroresNueva((e) => ({ ...e, imagen: true }));
      setTextoImagen({ texto: `${archivo.name} · no se subió`, lista: false });
      setErrorVariantes(mensajeDeImagen(error));
    }
  }

  async function cambiarImagen(i, input) {
    const archivo = input.files[0];
    limpiarErrorVariantes();
    if (!archivo) return;
    try {
      const imagenURL = await subirImagen(archivo);
      setVariantes((vs) => vs.map((v, j) => (j === i ? { ...v, imagenURL, archivo: archivo.name } : v)));
    } catch (error) {
      input.value = '';
      setErrorVariantes(mensajeDeImagen(error));
    }
  }

  // ---------- Paso 11 en el navegador (flujo 2.2.4) ----------
  // Las mismas reglas que revisa el backend, para avisar antes de mandar.
  // Regresa los datos listos o null si algo esta mal.
  function leerFormulario() {
    setErrores({});
    limpiarErrorVariantes();
    setSinVariantes(false);
    const nombre = datos.nombre.trim();
    const descripcion = datos.descripcion.trim();
    const precio = Number(datos.precio);

    const nuevos = {};
    if (!nombre) nuevos.nombre = 'Escribe el nombre del producto.';
    if (!descripcion) nuevos.descripcion = 'Escribe la descripción del producto.';
    if (datos.precio === '' || !(precio > 0)) {
      nuevos.precio = 'El precio debe ser mayor a 0.';
    } else if (precio > 99999.99) {
      nuevos.precio = 'El precio no puede ser mayor a $99,999.99.';
    } else if (Math.abs(precio * 100 - Math.round(precio * 100)) > 1e-6) {
      nuevos.precio = 'El precio puede tener máximo 2 decimales.';
    }
    if (!datos.categoria) nuevos.categoria = 'Elige una categoría.';

    const stockMalo = variantes
      .map((v, i) => (!Number.isInteger(v.stock) || v.stock < 0 || v.stock > 9999 ? i : -1))
      .filter((i) => i >= 0);
    setErrores(nuevos);
    setStockConError(stockMalo);

    // Datos escritos en la fila nueva que no se agregaron.
    const pendiente = nueva.color.trim() || nueva.talla;
    const primero = Object.keys(nuevos)[0];

    if (primero || stockMalo.length > 0) {
      mostrarAviso('error', 'Revisa los campos marcados.', 'El producto no se guardó. Corrige la información y vuelve a presionar "Guardar".');
      if (stockMalo.length > 0) {
        setErrorVariantes('La existencia de cada variante debe ser un número entero de 0 en adelante.');
      }
      campos.current[primero || 'nombre']?.focus();
      return null;
    }
    if (variantes.length === 0) {
      // Flujo 2.2.4 B
      setSinVariantes(true);
      mostrarAviso(
        'error',
        'El producto debe tener al menos una variante.',
        pendiente
          ? 'Presiona "+ Agregar variante" para agregar la talla y color que capturaste.'
          : 'Agrega una talla, un color, su imagen y la existencia inicial antes de guardar.',
      );
      (pendiente ? botonAgregar.current : campos.current.nuevaTalla)?.focus();
      return null;
    }
    if (pendiente) {
      setErrorVariantes('Capturaste una variante en la fila de abajo pero no la agregaste. Presiona "+ Agregar variante" o borra esos datos.');
      mostrarAviso('error', 'Revisa las variantes.', 'Hay una variante capturada que todavía no se agrega.');
      return null;
    }

    return {
      nombre,
      descripcion,
      precio: Math.round(precio * 100) / 100,
      idCategoria: Number(datos.categoria),
      variantes: variantes.map((v) => {
        const variante = { talla: v.talla, color: v.color, stock: v.stock, imagenURL: v.imagenURL || null };
        if (v.idVariante) {
          variante.idVariante = v.idVariante;
        }
        return variante;
      }),
    };
  }

  // ---------- Pasos 10 a 13 y flujo 2.2.1 ----------
  async function guardar(e) {
    e.preventDefault();
    if (guardando) return;
    limpiarAvisos();
    if (subiendo.current) {
      mostrarAviso('info', 'Espera a que termine de subir la imagen.');
      return;
    }
    const listos = leerFormulario();
    if (!listos) return;

    setGuardando(true);
    let producto;
    try {
      producto = idProducto
        ? await apiPanel('PUT', `/boutique/productos/${idProducto}`, listos)
        : await apiPanel('POST', '/boutique/productos', listos);
    } catch (error) {
      setGuardando(false);
      mostrarErrorAlGuardar(error);
      return;
    }
    const modo = idProducto ? 'actualizado' : 'registrado';
    navegar(`/panel/catalogo?guardado=${modo}&producto=${producto.idProducto}`);
  }

  function mostrarErrorAlGuardar(error) {
    if (error.estado === 403) {
      setVista('sin-permiso');
      return;
    }
    if (error.estado === 404) {
      setVista('no-encontrado');
      return;
    }
    if (error.estado === 400) {
      // Flujos 2.2.4 y 2.2.5: el backend dice que campo esta mal.
      const campo = CAMPO_DEL_ERROR[error.error];
      if (campo) {
        setErrores({ [campo]: error.message });
      } else if (error.error === 'ProductoSinVariantesError') {
        setSinVariantes(true);
      } else {
        setErrorVariantes(error.message);
      }
      mostrarAviso('error', 'Revisa los campos marcados.', error.message);
      return;
    }
    if (error.estado === 409) {
      // Una variante que se quiso quitar ya tiene pedidos (2.2.7).
      setErrorVariantes(error.message);
      mostrarAviso('error', 'No se pudieron guardar los cambios.', error.message);
      return;
    }
    // Flujo 2.2.8: conexion o base de datos. Los datos siguen en el formulario.
    setReintentar(true);
    mostrarAviso(
      'alerta',
      'No se pudieron guardar los cambios.',
      'Hubo un problema de conexión con el servidor. Tus datos siguen en el formulario: puedes reintentar o cancelar sin guardar.',
    );
  }

  // ---------- Pantalla ----------
  if (vista === 'sin-permiso') {
    return (
      <PaginaPanel nav="CATÁLOGO">
        <SinPermiso />
      </PaginaPanel>
    );
  }
  if (vista === 'no-encontrado') {
    return (
      <PaginaPanel nav="CATÁLOGO">
        <div className="vacio-box">
          <div className="circulo info">
            <Icono nombre="info" />
          </div>
          <h1>Ese producto ya no existe</h1>
          <p className="meta">Puede que alguien lo haya eliminado.</p>
          <Link className="btn sec" style={{ width: 260 }} to="/panel/catalogo">
            Volver al catálogo
          </Link>
        </div>
      </PaginaPanel>
    );
  }

  const conImagen = variantes.find((v) => v.imagenURL);
  const totalPiezas = variantes.reduce((suma, v) => suma + (Number.isInteger(v.stock) ? v.stock : 0), 0);
  const n = variantes.length;
  let textoGuardar = idProducto ? 'Guardar cambios' : 'Guardar producto';
  if (guardando) textoGuardar = 'Guardando…';
  else if (reintentar) textoGuardar = 'Reintentar';

  function campo(id, etiqueta, control, estilo) {
    return (
      <div className={errores[id] ? 'campo error' : 'campo'} style={estilo}>
        <label htmlFor={id}>{etiqueta}</label>
        {control}
        {errores[id] && <p className="ayuda">{errores[id]}</p>}
      </div>
    );
  }

  const propsDe = (id) => ({
    id,
    ref: (el) => (campos.current[id] = el),
    value: datos[id],
    onChange: (e) => cambiarDato(id, e.target.value),
  });

  return (
    <PaginaPanel nav="CATÁLOGO">
      <section>
        <Link className="enlace" to="/panel/catalogo">
          <Icono nombre="atras" />
          Volver al catálogo
        </Link>
        <h1>{idProducto ? 'Editar producto' : 'Agregar producto'}</h1>
        <p className="sub">Los campos marcados con * son obligatorios.</p>

        <Avisos aviso={aviso} />

        <form noValidate onSubmit={guardar}>
          <div className="producto-cols">
            {/* Pasos 4 y 5 */}
            <div className="caja">
              <div className="cabeza">
                <h2>Datos del producto</h2>
              </div>
              {campo(
                'nombre',
                'Nombre *',
                <input {...propsDe('nombre')} maxLength={100} autoComplete="off" placeholder="Ej. Vestido midi floral" />,
                { marginTop: 22 },
              )}
              {campo(
                'descripcion',
                'Descripción *',
                <textarea
                  {...propsDe('descripcion')}
                  rows={3}
                  maxLength={2000}
                  placeholder="Ej. Vestido de tirantes con estampado floral y largo midi."
                />,
              )}
              <div className="rejilla">
                {campo(
                  'precio',
                  'Precio (MXN) *',
                  <input
                    {...propsDe('precio')}
                    type="number"
                    min="0.01"
                    max="99999.99"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="0.00"
                  />,
                )}
                {campo(
                  'categoria',
                  'Categoría *',
                  <select {...propsDe('categoria')}>
                    <option value="">Elige una categoría</option>
                    {categorias.map((c) => (
                      <option key={c.idCategoria} value={String(c.idCategoria)}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>,
                )}
              </div>
            </div>

            <aside className="caja lila vista-previa">
              <div className="cabeza">
                <h2>Vista previa</h2>
                <span className="meta">Así se verá en la tienda</span>
              </div>
              <div>
                <Foto categoria={nombreCategoria} url={conImagen ? conImagen.imagenURL : null} />
              </div>
              <p className="previa-nombre">{datos.nombre.trim() || 'Nombre del producto'}</p>
              <p className="mono">{pesos(Number(datos.precio) || 0)} MXN</p>
              <p className="meta">
                {`${n} ${n === 1 ? 'variante' : 'variantes'} · ${totalPiezas} ${totalPiezas === 1 ? 'pieza' : 'piezas'} en existencia`}
              </p>
            </aside>
          </div>

          {/* Pasos 6 a 9 */}
          <div className="caja">
            <div className="cabeza">
              <h2>Variantes</h2>
              <span className="meta">
                {idProducto
                  ? 'Puedes editar la existencia, cambiar la imagen, agregar o quitar variantes'
                  : 'Al menos una talla y color'}
              </span>
            </div>
            {variantes.length > 0 && (
              <table className="tabla-variantes">
                <thead>
                  <tr>
                    <th>Foto</th>
                    <th>Talla</th>
                    <th>Color</th>
                    <th>Existencia</th>
                    <th>Imagen</th>
                    <th className="der">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {variantes.map((v, i) => (
                    <tr key={`${v.idVariante ?? 'n'}-${v.talla}-${v.color}`} className={repetida === i ? 'repetida' : undefined}>
                      <td>
                        <span className="miniatura chica">
                          <Foto categoria={nombreCategoria} url={v.imagenURL} />
                        </span>
                      </td>
                      <td className="mono">{talla(v.talla)}</td>
                      <td>
                        <span className="color-celda">
                          <span className="color" style={{ background: colorDeMuestra(v.color) }}></span>
                          {v.color}
                        </span>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="9999"
                          step="1"
                          inputMode="numeric"
                          className={stockConError.includes(i) ? 'con-error' : undefined}
                          value={Number.isInteger(v.stock) ? v.stock : ''}
                          onChange={(e) => cambiarStock(i, e.target.value)}
                          aria-label={`Existencia de ${talla(v.talla)} ${v.color}`}
                        />
                      </td>
                      <td className="meta">
                        {v.archivo || 'Sin imagen'}
                        <label className="cambiar-imagen">
                          {v.imagenURL ? 'Cambiar' : 'Agregar'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            hidden
                            onChange={(e) => cambiarImagen(i, e.target)}
                          />
                        </label>
                      </td>
                      <td>
                        <div className="acciones-tabla">
                          <button type="button" className="accion peligro" onClick={() => quitarVariante(i)}>
                            Quitar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {/* Flujo 2.2.4 B */}
            {sinVariantes && (
              <div className="sin-variantes">
                <b>Aún no hay variantes</b>
                <p>Usa la fila de abajo para agregar la primera talla y color.</p>
              </div>
            )}

            <div className="nueva-variante">
              <div className={erroresNueva.talla ? 'campo error' : 'campo'} style={{ width: 120 }}>
                <label htmlFor="nueva-talla">Talla</label>
                <select
                  id="nueva-talla"
                  ref={(el) => (campos.current.nuevaTalla = el)}
                  value={nueva.talla}
                  onChange={(e) => cambiarNueva('talla', e.target.value)}
                >
                  <option value="">—</option>
                  {TALLAS.map((t) => (
                    <option key={t} value={t}>
                      {talla(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className={erroresNueva.color ? 'campo error' : 'campo'} style={{ width: 180 }}>
                <label htmlFor="nueva-color">Color</label>
                <input
                  id="nueva-color"
                  maxLength={40}
                  autoComplete="off"
                  placeholder="Ej. Negro"
                  value={nueva.color}
                  onChange={(e) => cambiarNueva('color', e.target.value)}
                />
              </div>
              <div className={erroresNueva.stock ? 'campo error' : 'campo'} style={{ width: 150 }}>
                <label htmlFor="nueva-stock">Existencia inicial</label>
                <input
                  id="nueva-stock"
                  type="number"
                  min="0"
                  max="9999"
                  step="1"
                  inputMode="numeric"
                  placeholder="0"
                  value={nueva.stock}
                  onChange={(e) => cambiarNueva('stock', e.target.value)}
                />
              </div>
              <div className={erroresNueva.imagen ? 'campo imagen-campo error' : 'campo imagen-campo'}>
                <label htmlFor="nueva-imagen">Imagen</label>
                <label className={textoImagen.lista ? 'subir-imagen lista' : 'subir-imagen'} htmlFor="nueva-imagen">
                  {textoImagen.texto}
                </label>
                <input
                  id="nueva-imagen"
                  ref={entradaImagen}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => elegirImagenNueva(e.target)}
                />
              </div>
              <button type="button" className="btn sec chico" ref={botonAgregar} style={{ height: 44 }} onClick={agregarVariante}>
                + Agregar variante
              </button>
            </div>
            <p className="error-variantes" role="alert">
              {errorVariantes}
            </p>
          </div>

          {/* Paso 10 */}
          <div className="acciones-form">
            <Link className="btn sec chico" to="/panel/catalogo">
              Cancelar
            </Link>
            <button type="submit" className="btn chico" disabled={guardando}>
              {textoGuardar}
            </button>
          </div>
        </form>
      </section>
    </PaginaPanel>
  );
}
