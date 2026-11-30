// CU Generar Reporte de Ingresos: la Duena elige un periodo y ve lo que entro.
// Hora de Cd. Obregon (UTC-7 todo el año), igual que en el backend.
const ZONA = 'America/Hermosillo';
const FORMAS = { TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', CONTRA_ENTREGA: 'Pago en boutique' };
const ENTREGAS = { DOMICILIO: 'Domicilio', RECOGER_EN_BOUTIQUE: 'Recoger en boutique' };
const DIA = 24 * 60 * 60 * 1000;

let tipo = 'mes';

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-imprimir').innerHTML = `${ICONO_IMPRIMIR} Imprimir`;
  document.getElementById('ico-vacio').innerHTML = icono('info');
  document.getElementById('ico-candado').innerHTML = ICONO_CANDADO;

  document.querySelectorAll('.seg button').forEach((b) => {
    b.addEventListener('click', () => elegirTipo(b.dataset.tipo));
  });
  document.getElementById('form-periodo').addEventListener('submit', (e) => {
    e.preventDefault();
    generar();
  });
  document.getElementById('btn-imprimir').addEventListener('click', imprimir);
  document.getElementById('btn-reintentar').addEventListener('click', generar);
  // Si cambia quien usa el panel se vuelve a revisar el permiso.
  document.getElementById('selector-personal').addEventListener('change', () => location.reload());

  // Paso 2: al entrar se muestra el mes en curso.
  elegirTipo('mes');
  generar();
});

const ICONO_IMPRIMIR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/></svg>';
const ICONO_CANDADO = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10.5" width="14" height="10"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>';

// hoy() -> '2026-11-29' con la fecha de la compu
function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- Periodo ----------
function elegirTipo(nuevo) {
  tipo = nuevo;
  quitarErrores();
  document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('sel', b.dataset.tipo === tipo));

  const fecha = document.getElementById('fecha');
  mostrar('campo-fecha', tipo !== 'rango');
  mostrar('campo-desde', tipo === 'rango');
  mostrar('campo-hasta', tipo === 'rango');

  if (tipo === 'mes') {
    fecha.type = 'month';
    fecha.max = hoy().slice(0, 7);
    fecha.value = hoy().slice(0, 7);
    document.getElementById('etiqueta-fecha').textContent = 'Mes';
  } else if (tipo !== 'rango') {
    fecha.type = 'date';
    fecha.max = hoy();
    fecha.value = hoy();
    document.getElementById('etiqueta-fecha').textContent = tipo === 'dia' ? 'Fecha' : 'Un día de la semana';
  }
  document.getElementById('desde').max = hoy();
  document.getElementById('hasta').max = hoy();
}

function marcar(campo, mensaje) {
  document.getElementById(`campo-${campo}`).classList.add('error');
  const ayuda = document.getElementById(`ayuda-${campo}`);
  ayuda.textContent = mensaje;
  ayuda.classList.remove('oculto');
}

function quitarErrores() {
  ['fecha', 'desde', 'hasta'].forEach((c) => {
    document.getElementById(`campo-${c}`).classList.remove('error');
    mostrar(`ayuda-${c}`, false);
  });
}

// 2.2.2: las mismas reglas que revisa el backend, para avisar antes.
// Regresa la url del reporte o null si algo esta mal.
function validarFechas() {
  quitarErrores();
  if (tipo !== 'rango') {
    let fecha = document.getElementById('fecha').value;
    if (!fecha) {
      marcar('fecha', 'Elige una fecha.');
      return null;
    }
    if (tipo === 'mes') {
      fecha += '-01';
    }
    if (fecha > hoy()) {
      marcar('fecha', 'No puedes elegir fechas posteriores a hoy.');
      return null;
    }
    return `/boutique/reportes/ingresos?tipo=${tipo}&fecha=${fecha}`;
  }

  const desde = document.getElementById('desde').value;
  const hasta = document.getElementById('hasta').value;
  if (!desde) {
    marcar('desde', 'Captura la fecha de inicio.');
    return null;
  }
  if (!hasta) {
    marcar('hasta', 'Captura la fecha de fin.');
    return null;
  }
  if (hasta < desde) {
    marcar('hasta', 'Debe ser igual o posterior a la fecha de inicio.');
    return null;
  }
  if (hasta > hoy()) {
    marcar('hasta', 'No puedes elegir fechas posteriores a hoy.');
    return null;
  }
  if (new Date(hasta) - new Date(desde) >= 366 * DIA) {
    marcar('hasta', 'El rango no puede ser mayor a un año.');
    return null;
  }
  return `/boutique/reportes/ingresos?tipo=rango&desde=${desde}&hasta=${hasta}`;
}

// ---------- Pasos 4 a 6 ----------
async function generar() {
  limpiarAvisos();
  mostrar('btn-reintentar', false);
  const url = validarFechas();
  if (!url) {
    return;
  }

  let reporte;
  try {
    reporte = await api('GET', url);
  } catch (error) {
    if (error.estado === 403) {
      mostrarSinPermiso();
    } else if (error.estado === 400) {
      marcar(tipo === 'rango' ? 'hasta' : 'fecha', error.message);
    } else {
      mostrarError();
    }
    return;
  }
  pintarReporte(reporte);
}

function pintarReporte(r) {
  document.getElementById('periodo-texto').textContent = textoPeriodo(r);
  mostrar('reporte', true);
  document.getElementById('total').innerHTML = pesosGrande(r.total);
  document.getElementById('total-meta').textContent =
    r.pedidosPagados === 1 ? '1 pedido pagado' : `${r.pedidosPagados} pedidos pagados`;

  // 2.2.3: sin pagos aprobados solo queda el total en $0.00 y el aviso.
  if (r.pedidosPagados === 0) {
    mostrarSinIngresos();
    return;
  }
  mostrar('sin-ingresos', false);
  mostrar('con-ingresos', true);
  mostrar('kpi-pedidos', true);
  mostrar('kpi-promedio', true);

  document.getElementById('pedidos').textContent = r.pedidosPagados;
  document.getElementById('promedio').innerHTML = pesosGrande(r.promedio);
  document.getElementById('prendas').textContent = pesos(r.ventaPrendas);
  document.getElementById('envios').textContent = pesos(r.costosEnvio);
  document.getElementById('total-2').innerHTML = pesosGrande(r.total);

  document.getElementById('formas').innerHTML = r.porFormaPago
    .map(
      (f, i) => `
      <div class="fila"><span>${FORMAS[f.forma]}</span><span class="mono">${pesos(f.monto)} · ${f.porcentaje.toFixed(1)}%</span></div>
      <div class="barra-h"><i class="tono-${i + 1}" style="width:${f.porcentaje}%"></i></div>`,
    )
    .join('');

  pintarGrafica(r.porDia);

  document.getElementById('filas').innerHTML = r.pedidos
    .map(
      (p) => `
      <tr>
        <td class="mono">${escapar(p.folio)}</td>
        <td>${fechaHora(p.fechaAprobacion)}</td>
        <td>${escapar(p.clienta)}</td>
        <td>${FORMAS[p.formaPago]}</td>
        <td>${ENTREGAS[p.metodoEntrega] || '—'}</td>
        <td class="mono der">${pesos(p.monto)}</td>
      </tr>`,
    )
    .join('');

  document.getElementById('tarjetas').innerHTML = r.pedidos
    .map(
      (p) => `
      <div class="caja">
        <div class="fila"><b class="mono">${escapar(p.folio)}</b><span class="mono">${pesos(p.monto)}</span></div>
        <div class="fila meta"><span>${escapar(p.clienta)}</span><span>${fechaHora(p.fechaAprobacion)}</span></div>
        <div class="fila meta"><span>${FORMAS[p.formaPago]}</span><span>${ENTREGAS[p.metodoEntrega] || '—'}</span></div>
      </div>`,
    )
    .join('');
}

// Una barra por dia. Con pocos dias se pone el monto arriba de cada barra.
function pintarGrafica(dias) {
  const tope = Math.max(...dias.map((d) => d.monto), 1);
  const conMontos = dias.length <= 10;
  document.getElementById('grafica').innerHTML = dias
    .map((d) => {
      if (d.monto === 0) {
        return '<div><i class="cero"></i></div>';
      }
      const alto = Math.max(2, Math.round((d.monto / tope) * 150));
      const monto = conMontos ? `<b>${Math.round(d.monto).toLocaleString('es-MX')}</b>` : '';
      return `<div title="${d.fecha}: ${pesos(d.monto)}">${monto}<i style="height:${alto}px"></i></div>`;
    })
    .join('');

  // Con muchos dias (o en el celular) solo se pone la etiqueta de algunos.
  const caben = window.innerWidth < 560 ? 8 : 31;
  const cada = Math.ceil(dias.length / caben);
  document.getElementById('ejes').innerHTML = dias
    .map((d, i) => `<span>${i % cada === 0 ? etiquetaDia(d.fecha, dias.length <= 7) : ''}</span>`)
    .join('');
}

// '2026-11-23' -> 'Lun 23' en la semana, '23' en el mes
function etiquetaDia(texto, conNombre) {
  const dia = Number(texto.slice(8));
  if (!conNombre) {
    return dia;
  }
  const nombre = new Date(`${texto}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '');
  return `${nombre[0].toUpperCase()}${nombre.slice(1, 3)} ${dia}`;
}

// ---------- Textos de fechas ----------
function fechaCorta(valor) {
  return new Date(valor).toLocaleDateString('es-MX', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' });
}

function fechaHora(valor) {
  const opciones = { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false };
  return `${fechaCorta(valor)} ${new Date(valor).toLocaleTimeString('es-MX', opciones)}`;
}

function nombreDia(valor) {
  const nombre = new Date(valor).toLocaleDateString('es-MX', { timeZone: ZONA, weekday: 'long' });
  return nombre[0].toUpperCase() + nombre.slice(1);
}

function textoPeriodo(r) {
  if (r.tipo === 'dia') {
    return `${nombreDia(r.inicio)} ${fechaCorta(r.inicio)}`;
  }
  if (r.tipo === 'semana') {
    return `Semana del lunes ${fechaCorta(r.inicio)} al domingo ${fechaCorta(r.fin)}`;
  }
  if (r.tipo === 'mes') {
    const mes = new Date(r.inicio).toLocaleDateString('es-MX', { timeZone: ZONA, month: 'long', year: 'numeric' }).replace(' de ', ' ');
    return `${mes[0].toUpperCase()}${mes.slice(1)} · del ${fechaCorta(r.inicio)} al ${fechaCorta(r.fin)}`;
  }
  return `Del ${fechaCorta(r.inicio)} al ${fechaCorta(r.fin)}`;
}

// ---------- Flujos alternativos ----------
// 2.2.3
function mostrarSinIngresos() {
  mostrar('con-ingresos', false);
  mostrar('kpi-pedidos', false);
  mostrar('kpi-promedio', false);
  mostrar('sin-ingresos', true);
}

// 2.2.5: el guard del backend respondio 403. No se muestra ninguna cifra.
function mostrarSinPermiso() {
  mostrar('vista-reporte', false);
  mostrar('sin-permiso', true);
}

// 2.2.6: se queda el periodo elegido para volver a intentar.
function mostrarError() {
  mostrar('reporte', false);
  mostrarAviso('error', 'No se pudo generar el reporte, intenta de nuevo.',
    'Hubo un problema al consultar la información. Tu periodo sigue seleccionado.');
  mostrar('btn-reintentar', true);
}

// 2.2.4: la impresion del navegador; el CSS esconde el menu y los botones.
function imprimir() {
  const ahora = new Date().toLocaleString('es-MX', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'short' });
  document.getElementById('generado').textContent = `Generado el ${ahora} por Ana Lilia Hermosillo`;
  window.print();
}
