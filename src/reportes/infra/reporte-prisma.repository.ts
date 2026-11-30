import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PagoDelReporte } from '../dominio/entidades';
import { ReporteRepository } from '../dominio/reporte.repository';
import { BaseDeDatosNoDisponibleError } from '../dominio/errores';
import { PrismaService } from '../../prisma/prisma.service';

const conPedido = {
  pedido: { include: { cliente: { include: { usuario: true } } } },
} satisfies Prisma.PagoInclude;

type PagoConPedido = Prisma.PagoGetPayload<{ include: typeof conPedido }>;

function aPagoDelReporte(pago: PagoConPedido): PagoDelReporte {
  const usuario = pago.pedido.cliente.usuario;
  const subtotal = Number(pago.pedido.subtotal);
  const monto = Number(pago.monto);
  return {
    folio: pago.pedido.numPedido ?? '',
    fechaAprobacion: pago.fechaAprobacion ?? pago.fecha,
    clienta: `${usuario.nombre} ${usuario.apellido}`,
    formaPago: pago.metodo,
    metodoEntrega: pago.pedido.metodoEntrega,
    subtotal,
    // Lo que se cobro de mas sobre las prendas es el envio ($0 si recoge).
    costoEnvio: monto - subtotal,
    monto,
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
}
