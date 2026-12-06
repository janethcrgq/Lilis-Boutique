import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  DatosTarjeta,
  FormaPago,
  Pago,
  ResumenDelPedido,
} from '../dominio/entidades';
import { PagoRepository } from '../dominio/pago.repository';
import { PrismaService } from '../../prisma/prisma.service';
import { crearPago } from './crear-pago';
import { PedidoCambioError } from '../dominio/errores';

const completo = {
  pedido: { include: { cliente: { include: { usuario: true } } } },
  pagoTransferencia: true,
  pagoContraEntrega: true,
} satisfies Prisma.PagoInclude;

type PagoCompleto = Prisma.PagoGetPayload<{ include: typeof completo }>;

const paraResumen = {
  cliente: { include: { usuario: true } },
  envio: { include: { direccion: { include: { zona: true } } } },
  detalles: {
    include: {
      variante: { include: { producto: { include: { categoria: true } } } },
    },
  },
} satisfies Prisma.PedidoInclude;

type PedidoParaResumen = Prisma.PedidoGetPayload<{
  include: typeof paraResumen;
}>;

function aPago(pago: PagoCompleto): Pago {
  return {
    idPago: pago.idPago,
    idPedido: pago.idPedido,
    idCliente: pago.pedido.idCliente,
    nombreClienta: `${pago.pedido.cliente.usuario.nombre} ${pago.pedido.cliente.usuario.apellido}`,
    numPedido: pago.pedido.numPedido,
    fechaLimitePago: pago.pedido.fechaLimitePago,
    estadoPedido: pago.pedido.estadoPedido,
    metodoEntrega: pago.pedido.metodoEntrega,
    monto: Number(pago.monto),
    fecha: pago.fecha,
    estadoPago: pago.estadoPago,
    metodo: pago.metodo,
    folio: pago.pagoContraEntrega?.folio ?? null,
    numeroReferencia: pago.pagoTransferencia?.numeroReferencia ?? null,
    comprobanteURL: pago.pagoTransferencia?.comprobanteURL ?? null,
    motivoRechazo: pago.motivoRechazo,
  };
}

function aResumen(pedido: PedidoParaResumen): ResumenDelPedido {
  const direccion = pedido.envio?.direccion;
  return {
    idPedido: pedido.idPedido,
    idCliente: pedido.idCliente,
    numPedido: pedido.numPedido,
    estadoPedido: pedido.estadoPedido,
    fecha: pedido.fecha,
    fechaLimitePago: pedido.fechaLimitePago,
    subtotal: Number(pedido.subtotal),
    total: Number(pedido.total),
    metodoEntrega: pedido.metodoEntrega,
    costoEnvio: pedido.envio ? Number(pedido.envio.costoEnvio) : 0,
    zona: direccion?.zona.nombre ?? null,
    direccion: direccion
      ? `${direccion.calle} ${direccion.numeroCasa}, Col. ${direccion.colonia}`
      : null,
    nombreClienta: pedido.cliente.usuario.nombre,
    correoClienta: pedido.cliente.usuario.correo,
    prendas: pedido.detalles.map((d) => ({
      nombre: d.variante.producto.nombre,
      categoria: d.variante.producto.categoria.nombre,
      talla: d.variante.talla,
      color: d.variante.color,
      cantidad: d.cantidad,
      precioUnitario: Number(d.precioUnitario),
      imagenURL: d.variante.imagenURL,
    })),
  };
}

@Injectable()
export class PagoPrismaRepository implements PagoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPorId(idPago: number): Promise<Pago | null> {
    const pago = await this.prisma.pago.findUnique({
      where: { idPago },
      include: completo,
    });
    return pago ? aPago(pago) : null;
  }

  async buscarPendiente(idPedido: number): Promise<Pago | null> {
    const pago = await this.prisma.pago.findFirst({
      where: { idPedido, estadoPago: 'PENDIENTE' },
      orderBy: { idPago: 'desc' },
      include: completo,
    });
    return pago ? aPago(pago) : null;
  }

  async buscarPorFolio(folio: string): Promise<Pago | null> {
    const contraEntrega = await this.prisma.pagoContraEntrega.findUnique({
      where: { folio },
    });
    return contraEntrega ? this.buscarPorId(contraEntrega.idPago) : null;
  }

  async listarTransferenciasPendientes(): Promise<Pago[]> {
    const pagos = await this.prisma.pago.findMany({
      where: {
        metodo: 'TRANSFERENCIA',
        estadoPago: 'PENDIENTE',
        pagoTransferencia: { is: { comprobanteURL: { not: null } } },
      },
      orderBy: { idPago: 'asc' },
      include: completo,
    });
    return pagos.map(aPago);
  }

  async buscarUltimo(idPedido: number): Promise<Pago | null> {
    const pago = await this.prisma.pago.findFirst({
      where: { idPedido },
      orderBy: { idPago: 'desc' },
      include: completo,
    });
    return pago ? aPago(pago) : null;
  }

  async buscarResumen(idPedido: number): Promise<ResumenDelPedido | null> {
    const pedido = await this.prisma.pedido.findUnique({
      where: { idPedido },
      include: paraResumen,
    });
    return pedido ? aResumen(pedido) : null;
  }

  async crear(
    idPedido: number,
    metodo: FormaPago,
    monto: number,
  ): Promise<Pago> {
    const idPago = await this.prisma.$transaction((tx) =>
      crearPago(tx, idPedido, metodo, monto),
    );
    return this.obtener(idPago);
  }

  async aprobar(idPago: number, tarjeta?: DatosTarjeta): Promise<Pago> {
    await this.prisma.$transaction(async (tx) => {
      if (tarjeta) {
        await tx.pagoTarjeta.update({ where: { idPago }, data: tarjeta });
      }
      // Solo si sigue PENDIENTE y el pedido sigue esperando el pago: si otra
      // persona ya lo atendio (o vencio), no se cambia nada (requerimiento 3.2).
      const pago = await tx.pago.updateMany({
        where: { idPago, estadoPago: 'PENDIENTE' },
        // El reporte de ingresos cuenta el pago en esta fecha.
        data: { estadoPago: 'APROBADO', fechaAprobacion: new Date() },
      });
      if (pago.count === 0) {
        throw new PedidoCambioError();
      }
      const { idPedido } = await tx.pago.findUniqueOrThrow({
        where: { idPago },
      });
      const pedido = await tx.pedido.updateMany({
        where: { idPedido, estadoPedido: 'PENDIENTE_DE_PAGO' },
        data: { estadoPedido: 'PAGADO' },
      });
      if (pedido.count === 0) {
        throw new PedidoCambioError();
      }
    });
    return this.obtener(idPago);
  }

  async rechazar(idPago: number, tarjeta: DatosTarjeta): Promise<Pago> {
    await this.prisma.$transaction([
      this.prisma.pagoTarjeta.update({ where: { idPago }, data: tarjeta }),
      this.prisma.pago.update({
        where: { idPago },
        data: { estadoPago: 'RECHAZADO' },
      }),
    ]);
    return this.obtener(idPago);
  }

  async rechazarTransferencia(idPago: number, motivo: string): Promise<Pago> {
    const idNuevo = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.pago.updateMany({
        where: { idPago, estadoPago: 'PENDIENTE', metodo: 'TRANSFERENCIA' },
        data: { estadoPago: 'RECHAZADO', motivoRechazo: motivo },
      });
      if (count === 0) {
        throw new PedidoCambioError();
      }
      const rechazado = await tx.pago.findUniqueOrThrow({
        where: { idPago },
      });
      return crearPago(
        tx,
        rechazado.idPedido,
        'TRANSFERENCIA',
        Number(rechazado.monto),
      );
    });
    return this.obtener(idNuevo);
  }

  async cancelar(idPago: number): Promise<void> {
    await this.prisma.pago.update({
      where: { idPago },
      data: { estadoPago: 'CANCELADO' },
    });
  }

  async registrarComprobante(
    idPago: number,
    numeroReferencia: string,
    comprobanteURL: string,
  ): Promise<Pago> {
    await this.prisma.pagoTransferencia.update({
      where: { idPago },
      data: { numeroReferencia, comprobanteURL },
    });
    return this.obtener(idPago);
  }

  private async obtener(idPago: number): Promise<Pago> {
    const pago = await this.prisma.pago.findUniqueOrThrow({
      where: { idPago },
      include: completo,
    });
    return aPago(pago);
  }
}
