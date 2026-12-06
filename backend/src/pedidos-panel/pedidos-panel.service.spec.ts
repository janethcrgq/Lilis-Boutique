import type { Notificador } from '../notificaciones/dominio/notificador';
import type { Pago } from '../pagos/dominio/entidades';
import {
  OtroMetodoDePagoError,
  PedidoCambioError,
  SinComprobanteError,
} from '../pagos/dominio/errores';
import type { PagoRepository } from '../pagos/dominio/pago.repository';
import type { DatosDelPedido, PagoDelPanel } from './dominio/entidades';
import {
  FolioNoEncontradoError,
  NoSeRecogeEnBoutiqueError,
  PedidoNoCancelableError,
  PedidoNoEncontradoError,
} from './dominio/errores';
import type { PedidoPanelRepository } from './dominio/pedido-panel.repository';
import { PedidosPanelService } from './pedidos-panel.service';

function unPago(cambios: Partial<PagoDelPanel> = {}): PagoDelPanel {
  return {
    idPago: 50,
    metodo: 'TRANSFERENCIA',
    estadoPago: 'PENDIENTE',
    monto: 1249,
    fecha: new Date('2026-11-28T18:00:00Z'),
    fechaAprobacion: null,
    numeroReferencia: '889912',
    comprobanteURL: '/uploads/comprobantes/c.pdf',
    folio: null,
    motivoRechazo: null,
    ...cambios,
  };
}

function unPedido(cambios: Partial<DatosDelPedido> = {}): DatosDelPedido {
  return {
    idPedido: 128,
    numPedido: 'LB-000128',
    fecha: new Date('2026-11-28T18:00:00Z'),
    estadoPedido: 'PENDIENTE_DE_PAGO',
    metodoEntrega: 'DOMICILIO',
    fechaLimitePago: new Date('2026-11-30T18:00:00Z'),
    motivoCancelacion: null,
    subtotal: 1180,
    costoEnvio: 69,
    total: 1249,
    clienta: { idCliente: 3, nombre: 'María López', correo: 'maria@correo.com', telefono: null },
    prendas: [],
    pago: unPago(),
    pagosAnteriores: [],
    envio: null,
    ...cambios,
  };
}

// Lo que buscarPorFolio regresa del PagoRepository.
function pagoContraEntrega(cambios: Partial<Pago> = {}): Pago {
  return {
    idPago: 60,
    idPedido: 127,
    idCliente: 4,
    nombreClienta: 'Sofía Ruiz',
    numPedido: 'LB-000127',
    fechaLimitePago: null,
    estadoPedido: 'PENDIENTE_DE_PAGO',
    metodoEntrega: 'RECOGER_EN_BOUTIQUE',
    monto: 689,
    fecha: new Date(),
    estadoPago: 'PENDIENTE',
    metodo: 'CONTRA_ENTREGA',
    folio: 'CE-000060',
    numeroReferencia: null,
    comprobanteURL: null,
    motivoRechazo: null,
    ...cambios,
  };
}

describe('PedidosPanelService (CU Administrar Pedidos)', () => {
  let repo: jest.Mocked<PedidoPanelRepository>;
  let pagos: jest.Mocked<PagoRepository>;
  let notificador: jest.Mocked<Notificador>;
  let servicio: PedidosPanelService;

  beforeEach(() => {
    repo = {
      listar: jest.fn().mockResolvedValue({ pedidos: [], total: 0 }),
      buscarDetalle: jest.fn().mockResolvedValue(unPedido()),
      cobrarYEntregar: jest.fn().mockResolvedValue(true),
      marcarEntregado: jest.fn().mockResolvedValue(true),
      cancelarConMotivo: jest.fn().mockResolvedValue(true),
    };
    pagos = {
      buscarPorId: jest.fn(),
      buscarPendiente: jest.fn(),
      buscarPorFolio: jest.fn().mockResolvedValue(pagoContraEntrega()),
      listarTransferenciasPendientes: jest.fn(),
      crear: jest.fn(),
      aprobar: jest.fn(),
      rechazar: jest.fn(),
      rechazarTransferencia: jest.fn(),
      cancelar: jest.fn(),
      registrarComprobante: jest.fn(),
      buscarUltimo: jest.fn(),
      buscarResumen: jest.fn(),
    };
    notificador = {
      pagoAprobado: jest.fn(),
      comprobantePreliminar: jest.fn(),
      pedidoCancelado: jest.fn(),
      pagoRechazado: jest.fn(),
      comprobanteCompra: jest.fn(),
      nuevoPedido: jest.fn(),
    };
    servicio = new PedidosPanelService(repo, pagos, notificador);
  });

  describe('lista (paso 2 y 2.2.1)', () => {
    it('por defecto muestra "Por atender", la pagina 1 de 20 en 20', async () => {
      repo.listar.mockResolvedValue({ pedidos: [], total: 41 });
      const pagina = await servicio.listar({});
      expect(repo.listar.mock.calls).toContainEqual([{ estado: 'por-atender', buscar: null, pagina: 1, porPagina: 20 }]);
      expect(pagina.totalPaginas).toBe(3);
    });

    it('pasa la pestana y la busqueda', async () => {
      await servicio.listar({ estado: 'CANCELADO', buscar: 'maria', pagina: 2 });
      expect(repo.listar.mock.calls).toContainEqual([{ estado: 'CANCELADO', buscar: 'maria', pagina: 2, porPagina: 20 }]);
    });
  });

  describe('detalle (paso 4): solo los botones validos', () => {
    it('transferencia con comprobante: aprobar, rechazar y cancelar', async () => {
      const detalle = await servicio.detalle(128);
      expect(detalle.accionesValidas).toEqual(['APROBAR_PAGO', 'RECHAZAR_PAGO', 'CANCELAR']);
    });

    it('transferencia sin comprobante: solo cancelar', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ pago: unPago({ comprobanteURL: null }) }));
      expect((await servicio.detalle(128)).accionesValidas).toEqual(['CANCELAR']);
    });

    it('contra entrega pendiente: cobrar y entregar', async () => {
      repo.buscarDetalle.mockResolvedValue(
        unPedido({ metodoEntrega: 'RECOGER_EN_BOUTIQUE', pago: unPago({ metodo: 'CONTRA_ENTREGA', folio: 'CE-000050' }) }),
      );
      expect((await servicio.detalle(128)).accionesValidas).toEqual(['COBRAR_Y_ENTREGAR', 'CANCELAR']);
    });

    it('pagado para recoger: entregar; pagado a domicilio: gestionar envio', async () => {
      repo.buscarDetalle.mockResolvedValue(
        unPedido({ estadoPedido: 'PAGADO', metodoEntrega: 'RECOGER_EN_BOUTIQUE', pago: unPago({ estadoPago: 'APROBADO' }) }),
      );
      expect((await servicio.detalle(128)).accionesValidas).toEqual(['ENTREGAR', 'CANCELAR']);

      repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido: 'PAGADO', pago: unPago({ estadoPago: 'APROBADO' }) }));
      expect((await servicio.detalle(128)).accionesValidas).toEqual(['GESTIONAR_ENVIO', 'CANCELAR']);
    });

    it('enviado, entregado o cancelado: ningun boton', async () => {
      for (const estadoPedido of ['ENVIADO', 'ENTREGADO', 'CANCELADO'] as const) {
        repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido, pago: unPago({ estadoPago: 'APROBADO' }) }));
        expect((await servicio.detalle(128)).accionesValidas).toEqual([]);
      }
    });

    it('el carrito de una clienta no es un pedido', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido: 'EN_CARRITO' }));
      await expect(servicio.detalle(128)).rejects.toBeInstanceOf(PedidoNoEncontradoError);
      repo.buscarDetalle.mockResolvedValue(null);
      await expect(servicio.detalle(999)).rejects.toBeInstanceOf(PedidoNoEncontradoError);
    });
  });

  describe('aprobar pago (pasos 5 a 11)', () => {
    it('aprueba el pago vigente y avisa a la clienta', async () => {
      await servicio.aprobarPago(128);
      expect(pagos.aprobar.mock.calls).toContainEqual([50]);
      expect(notificador.pagoAprobado.mock.calls).toContainEqual([3, 'LB-000128', 1249]);
    });

    it('2.2.9: si el pago ya no esta pendiente no cambia nada', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido: 'PAGADO', pago: unPago({ estadoPago: 'APROBADO' }) }));
      await expect(servicio.aprobarPago(128)).rejects.toBeInstanceOf(PedidoCambioError);
      expect(pagos.aprobar.mock.calls).toHaveLength(0);
      expect(notificador.pagoAprobado.mock.calls).toHaveLength(0);
    });

    it('2.2.9: si otra persona lo aprobo al mismo tiempo, no avisa', async () => {
      pagos.aprobar.mockRejectedValue(new PedidoCambioError());
      await expect(servicio.aprobarPago(128)).rejects.toBeInstanceOf(PedidoCambioError);
      expect(notificador.pagoAprobado.mock.calls).toHaveLength(0);
    });

    it('sin comprobante o con otra forma de pago no aprueba', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ pago: unPago({ comprobanteURL: null }) }));
      await expect(servicio.aprobarPago(128)).rejects.toBeInstanceOf(SinComprobanteError);
      repo.buscarDetalle.mockResolvedValue(unPedido({ pago: unPago({ metodo: 'TARJETA' }) }));
      await expect(servicio.aprobarPago(128)).rejects.toBeInstanceOf(OtroMetodoDePagoError);
      expect(pagos.aprobar.mock.calls).toHaveLength(0);
    });

    it('3.4: si el correo falla, el pago queda aprobado', async () => {
      notificador.pagoAprobado.mockRejectedValue(new Error('sin correo'));
      await expect(servicio.aprobarPago(128)).resolves.toBeDefined();
      expect(pagos.aprobar.mock.calls).toContainEqual([50]);
    });
  });

  describe('rechazar pago (2.2.3)', () => {
    it('rechaza con su motivo y avisa con la fecha limite', async () => {
      await servicio.rechazarPago(128, 'El monto no coincide');
      expect(pagos.rechazarTransferencia.mock.calls).toContainEqual([50, 'El monto no coincide']);
      expect(notificador.pagoRechazado.mock.calls).toContainEqual([3, 'LB-000128', 'El monto no coincide', new Date('2026-11-30T18:00:00Z')]);
    });

    it('2.2.9: no rechaza un pago que ya cambio', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido: 'CANCELADO', pago: unPago({ estadoPago: 'CANCELADO' }) }));
      await expect(servicio.rechazarPago(128, 'x')).rejects.toBeInstanceOf(PedidoCambioError);
      expect(pagos.rechazarTransferencia.mock.calls).toHaveLength(0);
    });
  });

  describe('cobrar y entregar en la boutique (2.2.4)', () => {
    beforeEach(() => {
      repo.buscarDetalle.mockResolvedValue(
        unPedido({
          idPedido: 127,
          numPedido: 'LB-000127',
          total: 689,
          metodoEntrega: 'RECOGER_EN_BOUTIQUE',
          clienta: { idCliente: 4, nombre: 'Sofía Ruiz', correo: 's@correo.com', telefono: null },
          pago: unPago({ idPago: 60, metodo: 'CONTRA_ENTREGA', folio: 'CE-000060', monto: 689 }),
        }),
      );
    });

    it('busca el folio sin importar mayusculas ni espacios', async () => {
      await servicio.buscarPorFolio('  ce-000060 ');
      expect(pagos.buscarPorFolio.mock.calls).toContainEqual(['CE-000060']);
      expect(repo.buscarDetalle.mock.calls).toContainEqual([127]);
    });

    it('sin pago pendiente con ese folio responde "No hay un pago pendiente con ese folio"', async () => {
      pagos.buscarPorFolio.mockResolvedValue(null);
      await expect(servicio.buscarPorFolio('CE-999999')).rejects.toBeInstanceOf(FolioNoEncontradoError);
      pagos.buscarPorFolio.mockResolvedValue(pagoContraEntrega({ estadoPago: 'APROBADO' }));
      await expect(servicio.cobrarYEntregar('CE-000060')).rejects.toBeInstanceOf(FolioNoEncontradoError);
      expect(repo.cobrarYEntregar.mock.calls).toHaveLength(0);
    });

    it('cobra, entrega y manda el comprobante de compra', async () => {
      await servicio.cobrarYEntregar('CE-000060');
      expect(repo.cobrarYEntregar.mock.calls).toContainEqual([60, 127]);
      expect(notificador.comprobanteCompra.mock.calls).toContainEqual([4, 'LB-000127', 689]);
    });

    it('2.2.9: si otra persona ya lo cobro, no avisa', async () => {
      repo.cobrarYEntregar.mockResolvedValue(false);
      await expect(servicio.cobrarYEntregar('CE-000060')).rejects.toBeInstanceOf(PedidoCambioError);
      expect(notificador.comprobanteCompra.mock.calls).toHaveLength(0);
    });
  });

  describe('entregar un pedido ya pagado (2.2.5)', () => {
    it('entrega el pedido pagado que se recoge en la boutique', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido: 'PAGADO', metodoEntrega: 'RECOGER_EN_BOUTIQUE' }));
      await servicio.entregar(128);
      expect(repo.marcarEntregado.mock.calls).toContainEqual([128]);
      expect(notificador.comprobanteCompra.mock.calls).toContainEqual([3, 'LB-000128', 1249]);
    });

    it('no entrega en la boutique un pedido a domicilio', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido: 'PAGADO' }));
      await expect(servicio.entregar(128)).rejects.toBeInstanceOf(NoSeRecogeEnBoutiqueError);
    });

    it('2.2.9: no entrega un pedido que no esta pagado', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ metodoEntrega: 'RECOGER_EN_BOUTIQUE' }));
      await expect(servicio.entregar(128)).rejects.toBeInstanceOf(PedidoCambioError);
      expect(repo.marcarEntregado.mock.calls).toHaveLength(0);
    });
  });

  describe('cancelar pedido (2.2.7 y 2.2.8)', () => {
    it('pago pendiente: el pago queda CANCELADO', async () => {
      await servicio.cancelar(128, 'La clienta ya no lo quiere');
      expect(repo.cancelarConMotivo.mock.calls).toContainEqual([128, 'PENDIENTE_DE_PAGO', 'La clienta ya no lo quiere', {
        idPago: 50,
        estadoActual: 'PENDIENTE',
        nuevoEstado: 'CANCELADO',
      }]);
      expect(notificador.pedidoCancelado.mock.calls).toContainEqual([3, 'LB-000128', 'La clienta ya no lo quiere']);
    });

    it('pago aprobado: el pago queda REEMBOLSADO', async () => {
      repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido: 'PAGADO', pago: unPago({ estadoPago: 'APROBADO' }) }));
      await servicio.cancelar(128, 'Sin existencia');
      expect(repo.cancelarConMotivo.mock.calls).toContainEqual([128, 'PAGADO', 'Sin existencia', {
        idPago: 50,
        estadoActual: 'APROBADO',
        nuevoEstado: 'REEMBOLSADO',
      }]);
    });

    it('2.2.8: enviado, entregado o cancelado ya no se puede cancelar', async () => {
      for (const estadoPedido of ['ENVIADO', 'ENTREGADO', 'CANCELADO'] as const) {
        repo.buscarDetalle.mockResolvedValue(unPedido({ estadoPedido }));
        await expect(servicio.cancelar(128, 'x')).rejects.toBeInstanceOf(PedidoNoCancelableError);
      }
      expect(repo.cancelarConMotivo.mock.calls).toHaveLength(0);
      expect(notificador.pedidoCancelado.mock.calls).toHaveLength(0);
    });

    it('2.2.9: si cambio mientras se revisaba, no avisa', async () => {
      repo.cancelarConMotivo.mockResolvedValue(false);
      await expect(servicio.cancelar(128, 'x')).rejects.toBeInstanceOf(PedidoCambioError);
      expect(notificador.pedidoCancelado.mock.calls).toHaveLength(0);
    });
  });
});
