import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Notificador } from '../notificaciones/dominio/notificador';
import { NOTIFICADOR } from '../notificaciones/notificaciones.tokens';
import type { Pago } from '../pagos/dominio/entidades';
import {
  OtroMetodoDePagoError,
  PedidoCambioError,
  SinComprobanteError,
} from '../pagos/dominio/errores';
import type { PagoRepository } from '../pagos/dominio/pago.repository';
import { PAGO_REPOSITORY } from '../pagos/pagos.tokens';
import type {
  DatosDelPedido,
  DetalleDelPedido,
  PaginaDePedidos,
} from './dominio/entidades';
import {
  FolioNoEncontradoError,
  NoSeRecogeEnBoutiqueError,
  PedidoNoCancelableError,
  PedidoNoEncontradoError,
} from './dominio/errores';
import type { PedidoPanelRepository } from './dominio/pedido-panel.repository';
import {
  accionesValidas,
  esperaRevisionDeTransferencia,
  estadoPagoAlCancelar,
  sePuedeCancelar,
} from './dominio/reglas';
import { FiltroPedidosDto } from './dto/filtro-pedidos.dto';
import { PEDIDO_PANEL_REPOSITORY } from './pedidos-panel.tokens';

// Requerimiento 3.5: la lista se pagina de 20 en 20.
export const PEDIDOS_POR_PAGINA = 20;

// CU Administrar Pedidos. Cada accion vuelve a leer el pedido antes de
// cambiarlo y regresa el detalle actualizado para pintarlo (paso 11).
@Injectable()
export class PedidosPanelService {
  private readonly logger = new Logger('PedidosPanel');

  constructor(
    @Inject(PEDIDO_PANEL_REPOSITORY)
    private readonly repo: PedidoPanelRepository,
    @Inject(PAGO_REPOSITORY)
    private readonly pagos: PagoRepository,
    @Inject(NOTIFICADOR)
    private readonly notificador: Notificador,
  ) {}

  // Paso 2 y flujo 2.2.1.
  async listar(query: FiltroPedidosDto): Promise<PaginaDePedidos> {
    const pagina = query.pagina ?? 1;
    const { pedidos, total } = await this.repo.listar({
      estado: query.estado ?? 'por-atender',
      buscar: query.buscar || null,
      pagina,
      porPagina: PEDIDOS_POR_PAGINA,
    });
    return {
      pedidos,
      total,
      pagina,
      porPagina: PEDIDOS_POR_PAGINA,
      totalPaginas: Math.max(1, Math.ceil(total / PEDIDOS_POR_PAGINA)),
    };
  }

  // Paso 4.
  async detalle(idPedido: number): Promise<DetalleDelPedido> {
    const datos = await this.leer(idPedido);
    return { ...datos, accionesValidas: accionesValidas(datos) };
  }

  // Pasos 5 a 11: aprobar el pago por transferencia.
  async aprobarPago(idPedido: number): Promise<DetalleDelPedido> {
    const pedido = await this.leer(idPedido);
    const pago = this.transferenciaPorRevisar(pedido);

    // Lanza PedidoCambioError si otra persona ya lo atendio (2.2.9).
    await this.pagos.aprobar(pago.idPago);

    await this.avisar('pago aprobado', pedido, () =>
      this.notificador.pagoAprobado(
        pedido.clienta.idCliente,
        pedido.numPedido ?? '',
        pago.monto,
      ),
    );
    return this.detalle(idPedido);
  }

  // 2.2.3: rechazar el pago por transferencia.
  async rechazarPago(
    idPedido: number,
    motivo: string,
  ): Promise<DetalleDelPedido> {
    const pedido = await this.leer(idPedido);
    const pago = this.transferenciaPorRevisar(pedido);

    await this.pagos.rechazarTransferencia(pago.idPago, motivo);

    await this.avisar('pago rechazado', pedido, () =>
      this.notificador.pagoRechazado(
        pedido.clienta.idCliente,
        pedido.numPedido ?? '',
        motivo,
        pedido.fechaLimitePago,
      ),
    );
    return this.detalle(idPedido);
  }

  // 2.2.4 pasos 1 y 2: buscar el pago contra entrega por su folio.
  async buscarPorFolio(folio: string): Promise<DetalleDelPedido> {
    const pago = await this.pagoPendienteDelFolio(folio);
    return this.detalle(pago.idPedido);
  }

  // 2.2.4 pasos 3 a 6: cobrar en la boutique y entregar.
  async cobrarYEntregar(folio: string): Promise<DetalleDelPedido> {
    const pago = await this.pagoPendienteDelFolio(folio);
    const pedido = await this.leer(pago.idPedido);
    if (pedido.estadoPedido !== 'PENDIENTE_DE_PAGO') {
      throw new PedidoCambioError();
    }

    const hecho = await this.repo.cobrarYEntregar(pago.idPago, pedido.idPedido);
    if (!hecho) {
      throw new PedidoCambioError();
    }

    await this.avisar('comprobante de compra', pedido, () =>
      this.notificador.comprobanteCompra(
        pedido.clienta.idCliente,
        pedido.numPedido ?? '',
        pedido.total,
      ),
    );
    return this.detalle(pedido.idPedido);
  }

  // 2.2.5: entregar en la boutique un pedido ya pagado.
  async entregar(idPedido: number): Promise<DetalleDelPedido> {
    const pedido = await this.leer(idPedido);
    if (pedido.metodoEntrega !== 'RECOGER_EN_BOUTIQUE') {
      throw new NoSeRecogeEnBoutiqueError();
    }
    if (pedido.estadoPedido !== 'PAGADO') {
      throw new PedidoCambioError();
    }

    const hecho = await this.repo.marcarEntregado(idPedido);
    if (!hecho) {
      throw new PedidoCambioError();
    }

    await this.avisar('comprobante de compra', pedido, () =>
      this.notificador.comprobanteCompra(
        pedido.clienta.idCliente,
        pedido.numPedido ?? '',
        pedido.total,
      ),
    );
    return this.detalle(idPedido);
  }

  // 2.2.7: cancelar pedido (y 2.2.8 si ya no se puede).
  async cancelar(idPedido: number, motivo: string): Promise<DetalleDelPedido> {
    const pedido = await this.leer(idPedido);
    this.verificarCancelable(pedido);

    const hecho = await this.repo.cancelarConMotivo(
      idPedido,
      pedido.estadoPedido,
      motivo,
      estadoPagoAlCancelar(pedido.pago),
    );
    if (!hecho) {
      throw new PedidoCambioError();
    }

    await this.avisar('pedido cancelado', pedido, () =>
      this.notificador.pedidoCancelado(
        pedido.clienta.idCliente,
        pedido.numPedido ?? '',
        motivo,
      ),
    );
    return this.detalle(idPedido);
  }

  // El carrito de una clienta no es un pedido para el panel.
  private async leer(idPedido: number): Promise<DatosDelPedido> {
    const pedido = await this.repo.buscarDetalle(idPedido);
    if (!pedido || pedido.estadoPedido === 'EN_CARRITO') {
      throw new PedidoNoEncontradoError();
    }
    return pedido;
  }

  // Paso 8: el pago sigue PENDIENTE, es por transferencia y tiene comprobante.
  private transferenciaPorRevisar(pedido: DatosDelPedido) {
    const pago = pedido.pago;
    if (
      !pago ||
      pago.estadoPago !== 'PENDIENTE' ||
      pedido.estadoPedido !== 'PENDIENTE_DE_PAGO'
    ) {
      throw new PedidoCambioError();
    }
    if (pago.metodo !== 'TRANSFERENCIA') {
      throw new OtroMetodoDePagoError(pago.metodo);
    }
    if (!esperaRevisionDeTransferencia(pedido)) {
      throw new SinComprobanteError();
    }
    return pago;
  }

  private async pagoPendienteDelFolio(folio: string): Promise<Pago> {
    const pago = await this.pagos.buscarPorFolio(folio.trim().toUpperCase());
    if (!pago || pago.estadoPago !== 'PENDIENTE') {
      throw new FolioNoEncontradoError();
    }
    return pago;
  }

  private verificarCancelable(pedido: DatosDelPedido): void {
    if (!sePuedeCancelar(pedido)) {
      throw new PedidoNoCancelableError();
    }
  }

  // Requerimiento 3.4: si el correo falla, el cambio ya quedo guardado y
  // el aviso se registra para reenviarlo.
  private async avisar(
    que: string,
    pedido: DatosDelPedido,
    enviar: () => Promise<void>,
  ): Promise<void> {
    try {
      await enviar();
    } catch (error) {
      this.logger.error(
        `No se pudo enviar el aviso de ${que} del pedido ${pedido.numPedido} a la clienta ${pedido.clienta.idCliente}; queda pendiente de reenviar`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
