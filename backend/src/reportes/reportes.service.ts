import { Inject, Injectable } from '@nestjs/common';
import type {
  CategoriaVendida,
  ClientaFrecuente,
  FormaPago,
  IngresoPorDia,
  PagoDelReporte,
  TallaVendida,
  ReporteIngresos,
  TipoPeriodo,
} from './dominio/entidades';
import type { ReporteRepository } from './dominio/reporte.repository';
import { RangoInvalidoError } from './dominio/errores';
import { REPORTE_REPOSITORY } from './reportes.tokens';

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
// REGLA (3.3): se usa la hora de Cd. Obregon, que es UTC-7 todo el año.
const DESFASE = 7 * HORA;
const FORMAS: FormaPago[] = ['TARJETA', 'TRANSFERENCIA', 'CONTRA_ENTREGA'];

// Los dias se manejan como milisegundos de la medianoche de ese dia
// (sin hora de Obregon); asi sumar o restar dias es solo sumar DIA.
function aDia(texto: string): number {
  const [anio, mes, dia] = texto.split('-').map(Number);
  const ms = Date.UTC(anio, mes - 1, dia);
  if (new Date(ms).toISOString().slice(0, 10) !== texto) {
    throw new RangoInvalidoError(`La fecha ${texto} no existe`);
  }
  return ms;
}

function diaDe(fecha: Date): number {
  return Math.floor((fecha.getTime() - DESFASE) / DIA) * DIA;
}

function textoDe(dia: number): string {
  return new Date(dia).toISOString().slice(0, 10);
}

const redondear = (n: number) => Math.round(n * 100) / 100;

@Injectable()
export class ReportesService {
  constructor(
    @Inject(REPORTE_REPOSITORY)
    private readonly repo: ReporteRepository,
  ) {}

  // Pasos 4 a 6 del CU Generar Reporte de Ingresos.
  async ingresosDelPeriodo(
    tipo: TipoPeriodo,
    fecha?: string,
    desde?: string,
    hasta?: string,
  ): Promise<ReporteIngresos> {
    const { primerDia, ultimoDia, diaElegido } = this.calcularRango(tipo, fecha, desde, hasta);
    this.validarRango(tipo, primerDia, ultimoDia, diaElegido);

    const inicio = new Date(primerDia + DESFASE);
    const fin = new Date(ultimoDia + DIA + DESFASE - 1);
    const pagos = await this.repo.pagosAprobadosEntre(inicio, fin);
    const reporte = this.armarReporte(tipo, primerDia, ultimoDia, pagos);
    // Lo que falta por cobrar es de hoy, no depende del periodo elegido.
    reporte.sinPagar = await this.repo.pedidosSinPagar();
    return reporte;
  }

  // Paso 5 y 2.2.1: el dia completo, la semana de lunes a domingo
  // o el mes del dia 1 al ultimo.
  private calcularRango(tipo: TipoPeriodo, fecha?: string, desde?: string, hasta?: string) {
    if (tipo === 'rango') {
      if (!desde || !hasta) {
        throw new RangoInvalidoError('Captura la fecha de inicio y la fecha de fin');
      }
      const primerDia = aDia(desde);
      const ultimoDia = aDia(hasta);
      return { primerDia, ultimoDia, diaElegido: ultimoDia };
    }

    if (!fecha) {
      throw new RangoInvalidoError('Elige una fecha');
    }
    const dia = aDia(fecha);
    if (tipo === 'dia') {
      return { primerDia: dia, ultimoDia: dia, diaElegido: dia };
    }
    if (tipo === 'semana') {
      const diasDesdeLunes = (new Date(dia).getUTCDay() + 6) % 7;
      const lunes = dia - diasDesdeLunes * DIA;
      return { primerDia: lunes, ultimoDia: lunes + 6 * DIA, diaElegido: dia };
    }
    const d = new Date(dia);
    const primero = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    const ultimo = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0);
    return { primerDia: primero, ultimoDia: ultimo, diaElegido: primero };
  }

  // REGLA (2.2.2 y 3.3)
  private validarRango(tipo: TipoPeriodo, primerDia: number, ultimoDia: number, diaElegido: number) {
    const hoy = diaDe(new Date());
    if (primerDia > ultimoDia) {
      throw new RangoInvalidoError('La fecha de fin debe ser igual o posterior a la fecha de inicio');
    }
    if (diaElegido > hoy) {
      throw new RangoInvalidoError('No puedes elegir fechas posteriores a hoy');
    }
    if (tipo === 'rango' && ultimoDia - primerDia >= 366 * DIA) {
      throw new RangoInvalidoError('El rango no puede ser mayor a un año');
    }
  }

  // Paso 6. Si no hay pagos todo queda en 0 (2.2.3).
  private armarReporte(
    tipo: TipoPeriodo,
    primerDia: number,
    ultimoDia: number,
    pagos: PagoDelReporte[],
  ): ReporteIngresos {
    let total = 0;
    let ventaPrendas = 0;
    let costosEnvio = 0;
    for (const p of pagos) {
      total += p.monto;
      ventaPrendas += p.subtotal;
      costosEnvio += p.costoEnvio;
    }

    const porFormaPago = FORMAS.map((forma) => {
      const monto = pagos
        .filter((p) => p.formaPago === forma)
        .reduce((suma, p) => suma + p.monto, 0);
      const porcentaje = total > 0 ? Math.round((monto / total) * 1000) / 10 : 0;
      return { forma, monto: redondear(monto), porcentaje };
    });

    // Cada dia con lo que entro por cada forma de pago (barras apiladas).
    const porDia: IngresoPorDia[] = [];
    for (let dia = primerDia; dia <= ultimoDia; dia += DIA) {
      const delDia = pagos.filter((p) => diaDe(p.fechaAprobacion) === dia);
      const porForma = { TARJETA: 0, TRANSFERENCIA: 0, CONTRA_ENTREGA: 0 };
      for (const p of delDia) {
        porForma[p.formaPago] += p.monto;
      }
      for (const forma of FORMAS) {
        porForma[forma] = redondear(porForma[forma]);
      }
      const monto = delDia.reduce((suma, p) => suma + p.monto, 0);
      porDia.push({ fecha: textoDe(dia), monto: redondear(monto), pedidos: delDia.length, porForma });
    }

    return {
      tipo,
      inicio: new Date(primerDia + DESFASE),
      fin: new Date(ultimoDia + DIA + DESFASE - 1),
      total: redondear(total),
      pedidosPagados: pagos.length,
      promedio: pagos.length > 0 ? redondear(total / pagos.length) : 0,
      ventaPrendas: redondear(ventaPrendas),
      costosEnvio: redondear(costosEnvio),
      porFormaPago,
      porDia,
      pedidos: pagos,
      clientas: this.clientasFrecuentes(pagos),
      ...this.masVendido(pagos),
      sinPagar: [],
    };
  }

  // Cuantas veces compro cada clienta y cuanto gasto. Se manda ordenado por
  // lo que gasto; la pantalla deja reordenar por numero de compras.
  private clientasFrecuentes(pagos: PagoDelReporte[]): ClientaFrecuente[] {
    const clientas = new Map<number, ClientaFrecuente>();
    for (const p of pagos) {
      const c = clientas.get(p.idCliente) ?? {
        idCliente: p.idCliente,
        clienta: p.clienta,
        pedidos: 0,
        gastado: 0,
        promedio: 0,
      };
      c.pedidos += 1;
      c.gastado += p.monto;
      clientas.set(p.idCliente, c);
    }
    return [...clientas.values()]
      .map((c) => ({ ...c, gastado: redondear(c.gastado), promedio: redondear(c.gastado / c.pedidos) }))
      .sort((a, b) => b.gastado - a.gastado || b.pedidos - a.pedidos);
  }

  // Piezas vendidas por categoria y por talla en los pedidos pagados.
  private masVendido(pagos: PagoDelReporte[]): { categorias: CategoriaVendida[]; tallas: TallaVendida[] } {
    const categorias = new Map<string, CategoriaVendida>();
    const tallas = new Map<string, TallaVendida>();
    for (const prenda of pagos.flatMap((p) => p.prendas)) {
      const c = categorias.get(prenda.categoria) ?? { categoria: prenda.categoria, piezas: 0, monto: 0 };
      c.piezas += prenda.cantidad;
      c.monto += prenda.importe;
      categorias.set(prenda.categoria, c);

      const t = tallas.get(prenda.talla) ?? { talla: prenda.talla, piezas: 0 };
      t.piezas += prenda.cantidad;
      tallas.set(prenda.talla, t);
    }
    return {
      categorias: [...categorias.values()]
        .map((c) => ({ ...c, monto: redondear(c.monto) }))
        .sort((a, b) => b.piezas - a.piezas || b.monto - a.monto),
      tallas: [...tallas.values()].sort((a, b) => b.piezas - a.piezas),
    };
  }
}
