import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PagoDelReporte, PedidoSinPagar } from '../dominio/entidades';
import { ReporteRepository } from '../dominio/reporte.repository';
import { BaseDeDatosNoDisponibleError } from '../dominio/errores';
import { PrismaService } from '../../prisma/prisma.service';
import { textoTalla } from '../../catalogo/catalogo.service';

const conPedido = {
  pagoTransferencia: true,
  pedido: {
    include: {
      cliente: { include: { usuario: true } },
      detalles: {
        include: { variante: { include: { producto: { include: { categoria: true } } } } },
      },
    },
  },
} satisfies Prisma.PagoInclude;

type PagoConPedido = Prisma.PagoGetPayload<{ include: typeof conPedido }>;

const conClientaYPagos = {
  cliente: { include: { usuario: true } },
  pagos: { include: { pagoTransferencia: true }, orderBy: { idPago: 'asc' } },
} satisfies Prisma.PedidoInclude;

type PedidoConPagos = Prisma.PedidoGetPayload<{ include: typeof conClientaYPagos }>;

function aPagoDelReporte(pago: PagoConPedido): PagoDelReporte {
  const pedido = pago.pedido;
  const usuario = pedido.cliente.usuario;
  const subtotal = Number(pedido.subtotal);
  const monto = Number(pago.monto);
  return {
    idPedido: pedido.idPedido,
    folio: pedido.numPedido ?? '',
    fechaAprobacion: pago.fechaAprobacion ?? pago.fecha,
    idCliente: pedido.idCliente,
    clienta: `${usuario.nombre} ${usuario.apellido}`,
    formaPago: pago.metodo,
    metodoEntrega: pedido.metodoEntrega,
    subtotal,
    // Lo que se cobro de mas sobre las prendas es el envio ($0 si recoge).
    costoEnvio: monto - subtotal,
    monto,
    comprobanteURL: pago.pagoTransferencia?.comprobanteURL ?? null,
    prendas: pedido.detalles.map((d) => ({
      categoria: d.variante.producto.categoria.nombre,
      talla: textoTalla(d.variante.talla),
      cantidad: d.cantidad,
      importe: d.cantidad * Number(d.precioUnitario),
    })),
  };
}

function aPedidoSinPagar(pedido: PedidoConPagos): PedidoSinPagar {
  const usuario = pedido.cliente.usuario;
  const pago = pedido.pagos[pedido.pagos.length - 1];
  return {
    idPedido: pedido.idPedido,
    folio: pedido.numPedido ?? '',
    clienta: `${usuario.nombre} ${usuario.apellido}`,
    total: Number(pedido.total),
    formaPago: pago?.metodo ?? null,
    fechaLimitePago: pedido.fechaLimitePago,
    subioComprobante:
      pago?.estadoPago === 'PENDIENTE' && Boolean(pago.pagoTransferencia?.comprobanteURL),
  };
}

@Injectable()
export class ReportePrismaRepository implements ReporteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async pagosAprobadosEntre(inicio: Date, fin: Date): Promise<PagoDelReporte[]> {
    let pagos: PagoConPedido[];
    try {
      pagos = await this.prisma.pago.findMany({
        where: {
          estadoPago: 'APROBADO',
          fechaAprobacion: { gte: inicio, lte: fin },
        },
        include: conPedido,
        orderBy: { fechaAprobacion: 'asc' },
      });
    } catch {
      // 2.2.6: la base de datos no respondio.
      throw new BaseDeDatosNoDisponibleError();
    }
    return pagos.map(aPagoDelReporte);
  }

  // Pedidos confirmados que siguen esperando el pago, sin importar el periodo.
  async pedidosSinPagar(): Promise<PedidoSinPagar[]> {
    let pedidos: PedidoConPagos[];
    try {
      pedidos = await this.prisma.pedido.findMany({
        where: { estadoPedido: 'PENDIENTE_DE_PAGO' },
        include: conClientaYPagos,
        orderBy: { fechaLimitePago: 'asc' },
      });
    } catch {
      throw new BaseDeDatosNoDisponibleError();
    }
    return pedidos.map(aPedidoSinPagar);
  }
}
