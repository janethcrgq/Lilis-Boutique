import { Injectable } from '@nestjs/common';
import { EstadoPedido, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  CambioDePagoAlCancelar,
  DatosDelPedido,
  FiltroPedidos,
  PagoDelPanel,
  PedidoDelPanel,
} from '../dominio/entidades';
import type { PedidoPanelRepository } from '../dominio/pedido-panel.repository';

const paraLista = {
  cliente: { include: { usuario: true } },
  pagos: { orderBy: { idPago: 'desc' }, take: 1 },
} satisfies Prisma.PedidoInclude;

type FilaDeLista = Prisma.PedidoGetPayload<{ include: typeof paraLista }>;

const paraDetalle = {
  cliente: { include: { usuario: true } },
  detalles: {
    include: {
      variante: { include: { producto: { include: { categoria: true } } } },
    },
  },
  pagos: {
    orderBy: { idPago: 'desc' },
    include: { pagoTransferencia: true, pagoContraEntrega: true },
  },
  envio: { include: { direccion: { include: { zona: true } } } },
} satisfies Prisma.PedidoInclude;

type FilaDeDetalle = Prisma.PedidoGetPayload<{ include: typeof paraDetalle }>;

// Se usa dentro de la transaccion: si algo ya cambio, se lanza para que
// no se guarde nada y el repositorio regresa false.
class SinCambios extends Error {}

function aPedidoDelPanel(fila: FilaDeLista): PedidoDelPanel {
  const pago = fila.pagos[0];
  return {
    idPedido: fila.idPedido,
    numPedido: fila.numPedido,
    fecha: fila.fecha,
    clienta: `${fila.cliente.usuario.nombre} ${fila.cliente.usuario.apellido}`,
    total: Number(fila.total),
    metodoEntrega: fila.metodoEntrega,
    formaPago: pago?.metodo ?? null,
    estadoPago: pago?.estadoPago ?? null,
    estadoPedido: fila.estadoPedido,
  };
}

function aPago(pago: FilaDeDetalle['pagos'][number]): PagoDelPanel {
  return {
    idPago: pago.idPago,
    metodo: pago.metodo,
    estadoPago: pago.estadoPago,
    monto: Number(pago.monto),
    fecha: pago.fecha,
    fechaAprobacion: pago.fechaAprobacion,
    numeroReferencia: pago.pagoTransferencia?.numeroReferencia ?? null,
    comprobanteURL: pago.pagoTransferencia?.comprobanteURL ?? null,
    folio: pago.pagoContraEntrega?.folio ?? null,
    motivoRechazo: pago.motivoRechazo,
  };
}

function aDetalle(fila: FilaDeDetalle): DatosDelPedido {
  const usuario = fila.cliente.usuario;
  const [pago, ...anteriores] = fila.pagos.map(aPago);
  const envio = fila.envio;
  return {
    idPedido: fila.idPedido,
    numPedido: fila.numPedido,
    fecha: fila.fecha,
    estadoPedido: fila.estadoPedido,
    metodoEntrega: fila.metodoEntrega,
    fechaLimitePago: fila.fechaLimitePago,
    motivoCancelacion: fila.motivoCancelacion,
    subtotal: Number(fila.subtotal),
    costoEnvio: envio ? Number(envio.costoEnvio) : 0,
    total: Number(fila.total),
    clienta: {
      idCliente: fila.idCliente,
      nombre: `${usuario.nombre} ${usuario.apellido}`,
      correo: usuario.correo,
      telefono: usuario.telefono,
    },
    prendas: fila.detalles.map((d) => ({
      nombre: d.variante.producto.nombre,
      categoria: d.variante.producto.categoria.nombre,
      talla: d.variante.talla,
      color: d.variante.color,
      cantidad: d.cantidad,
      precioUnitario: Number(d.precioUnitario),
      imagenURL: d.variante.imagenURL,
    })),
    pago: pago ?? null,
    pagosAnteriores: anteriores,
    envio: envio
      ? {
          direccion: `${envio.direccion.calle} ${envio.direccion.numeroCasa}, Col. ${envio.direccion.colonia}`,
          referencias: envio.direccion.referencias,
          zona: envio.direccion.zona.nombre,
          estadoEnvio: envio.estadoEnvio,
          nombreRepartidor: envio.nombreRepartidor,
          placas: envio.placas,
        }
      : null,
  };
}

// Pestana de estado (2.2.1). El carrito nunca se muestra.
function dondeEstado(estado: FiltroPedidos['estado']): Prisma.PedidoWhereInput {
  if (estado === 'por-atender') {
    return { estadoPedido: { in: ['PENDIENTE_DE_PAGO', 'PAGADO'] } };
  }
  if (estado === 'todos') {
    return { estadoPedido: { not: 'EN_CARRITO' } };
  }
  return { estadoPedido: estado };
}

// Buscador (2.2.1): cada palabra tiene que aparecer en el numero de pedido,
// el nombre o apellido de la clienta o el folio de pago.
// Asi "maria lopez" encuentra a María López.
function dondeBuscar(buscar: string | null): Prisma.PedidoWhereInput[] {
  if (!buscar) {
    return [];
  }
  return buscar
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra) => ({
      OR: [
        { numPedido: { contains: palabra } },
        { cliente: { usuario: { nombre: { contains: palabra } } } },
        { cliente: { usuario: { apellido: { contains: palabra } } } },
        {
          pagos: {
            some: { pagoContraEntrega: { is: { folio: { contains: palabra } } } },
          },
        },
      ],
    }));
}

@Injectable()
export class PedidoPanelPrismaRepository implements PedidoPanelRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(
    filtro: FiltroPedidos,
  ): Promise<{ pedidos: PedidoDelPanel[]; total: number }> {
    const where: Prisma.PedidoWhereInput = {
      AND: [dondeEstado(filtro.estado), ...dondeBuscar(filtro.buscar)],
    };
    const [filas, total] = await this.prisma.$transaction([
      this.prisma.pedido.findMany({
        where,
        include: paraLista,
        orderBy: { idPedido: 'desc' },
        skip: (filtro.pagina - 1) * filtro.porPagina,
        take: filtro.porPagina,
      }),
      this.prisma.pedido.count({ where }),
    ]);
    return { pedidos: filas.map(aPedidoDelPanel), total };
  }

  async buscarDetalle(idPedido: number): Promise<DatosDelPedido | null> {
    const fila = await this.prisma.pedido.findUnique({
      where: { idPedido },
      include: paraDetalle,
    });
    return fila ? aDetalle(fila) : null;
  }

  cobrarYEntregar(idPago: number, idPedido: number): Promise<boolean> {
    return this.enTransaccion(async (tx) => {
      const pago = await tx.pago.updateMany({
        where: { idPago, idPedido, estadoPago: 'PENDIENTE' },
        // El reporte de ingresos cuenta el pago en esta fecha.
        data: { estadoPago: 'APROBADO', fechaAprobacion: new Date() },
      });
      const pedido = await tx.pedido.updateMany({
        where: { idPedido, estadoPedido: 'PENDIENTE_DE_PAGO' },
        data: { estadoPedido: 'ENTREGADO' },
      });
      if (pago.count === 0 || pedido.count === 0) {
        throw new SinCambios();
      }
    });
  }

  async marcarEntregado(idPedido: number): Promise<boolean> {
    const { count } = await this.prisma.pedido.updateMany({
      where: {
        idPedido,
        estadoPedido: 'PAGADO',
        metodoEntrega: 'RECOGER_EN_BOUTIQUE',
      },
      data: { estadoPedido: 'ENTREGADO' },
    });
    return count === 1;
  }

  cancelarConMotivo(
    idPedido: number,
    estadoActual: EstadoPedido,
    motivo: string,
    pago: CambioDePagoAlCancelar | null,
  ): Promise<boolean> {
    return this.enTransaccion(async (tx) => {
      const pedido = await tx.pedido.updateMany({
        where: { idPedido, estadoPedido: estadoActual },
        data: { estadoPedido: 'CANCELADO', motivoCancelacion: motivo },
      });
      if (pedido.count === 0) {
        throw new SinCambios();
      }

      if (pago) {
        const cambio = await tx.pago.updateMany({
          where: {
            idPago: pago.idPago,
            idPedido,
            estadoPago: pago.estadoActual,
          },
          data: { estadoPago: pago.nuevoEstado },
        });
        if (cambio.count === 0) {
          throw new SinCambios();
        }
      }

      // Las piezas regresan al inventario.
      const detalles = await tx.detallePedido.findMany({ where: { idPedido } });
      for (const d of detalles) {
        await tx.varianteProducto.update({
          where: { idVariante: d.idVariante },
          data: { stock: { increment: d.cantidad } },
        });
      }
    });
  }

  private async enTransaccion(
    cambios: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<boolean> {
    try {
      await this.prisma.$transaction(cambios);
      return true;
    } catch (error) {
      if (error instanceof SinCambios) {
        return false;
      }
      throw error;
    }
  }
}
