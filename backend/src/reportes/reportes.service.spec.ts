import type { PagoDelReporte, PedidoSinPagar } from './dominio/entidades';
import { RangoInvalidoError } from './dominio/errores';
import type { ReporteRepository } from './dominio/reporte.repository';
import { ReportesService } from './reportes.service';

function unPago(cambios: Partial<PagoDelReporte> = {}): PagoDelReporte {
  return {
    idPedido: 1,
    folio: 'LB-000001',
    // 23/nov 10:00 en Obregon
    fechaAprobacion: new Date('2026-11-23T17:00:00Z'),
    idCliente: 3,
    clienta: 'María López',
    formaPago: 'TARJETA',
    metodoEntrega: 'RECOGER_EN_BOUTIQUE',
    subtotal: 100,
    costoEnvio: 0,
    monto: 100,
    comprobanteURL: null,
    prendas: [{ categoria: 'Blusas', talla: 'M', cantidad: 1, importe: 100 }],
    ...cambios,
  };
}

const pendiente: PedidoSinPagar = {
  idPedido: 9,
  folio: 'LB-000009',
  clienta: 'Daniela Ruiz',
  total: 450,
  formaPago: 'TRANSFERENCIA',
  fechaLimitePago: new Date('2026-11-30T18:00:00Z'),
  subioComprobante: true,
};

function servicioCon(pagos: PagoDelReporte[], sinPagar: PedidoSinPagar[] = []) {
  const repo: jest.Mocked<ReporteRepository> = {
    pagosAprobadosEntre: jest.fn().mockResolvedValue(pagos),
    pedidosSinPagar: jest.fn().mockResolvedValue(sinPagar),
  };
  return { servicio: new ReportesService(repo), repo };
}

describe('ReportesService', () => {
  it('suma el total, el promedio y lo de cada forma de pago', async () => {
    const { servicio } = servicioCon([
      unPago({ monto: 100 }),
      unPago({ idPedido: 2, formaPago: 'TRANSFERENCIA', monto: 300, subtotal: 231, costoEnvio: 69 }),
    ]);
    const r = await servicio.ingresosDelPeriodo('mes', '2026-11-01');
    expect(r.total).toBe(400);
    expect(r.promedio).toBe(200);
    expect(r.costosEnvio).toBe(69);
    expect(r.porFormaPago.find((f) => f.forma === 'TRANSFERENCIA')?.porcentaje).toBe(75);
  });

  it('separa a la clienta que compra seguido de la que gasta mas', async () => {
    const seguido = Array.from({ length: 10 }, (_, i) =>
      unPago({ idPedido: i + 1, idCliente: 1, clienta: 'Ana', monto: 100 }),
    );
    const gasta = Array.from({ length: 3 }, (_, i) =>
      unPago({ idPedido: 20 + i, idCliente: 2, clienta: 'Bety', monto: 500 }),
    );
    const { servicio } = servicioCon([...seguido, ...gasta]);
    const r = await servicio.ingresosDelPeriodo('mes', '2026-11-01');
    expect(r.clientas).toEqual([
      { idCliente: 2, clienta: 'Bety', pedidos: 3, gastado: 1500, promedio: 500 },
      { idCliente: 1, clienta: 'Ana', pedidos: 10, gastado: 1000, promedio: 100 },
    ]);
  });

  it('cuenta las piezas por categoria y por talla', async () => {
    const { servicio } = servicioCon([
      unPago({
        prendas: [
          { categoria: 'Vestidos', talla: 'M', cantidad: 2, importe: 1000 },
          { categoria: 'Blusas', talla: 'S', cantidad: 1, importe: 300 },
        ],
      }),
      unPago({ idPedido: 2, prendas: [{ categoria: 'Blusas', talla: 'M', cantidad: 2, importe: 500 }] }),
    ]);
    const r = await servicio.ingresosDelPeriodo('mes', '2026-11-01');
    expect(r.categorias).toEqual([
      { categoria: 'Blusas', piezas: 3, monto: 800 },
      { categoria: 'Vestidos', piezas: 2, monto: 1000 },
    ]);
    expect(r.tallas).toEqual([
      { talla: 'M', piezas: 4 },
      { talla: 'S', piezas: 1 },
    ]);
  });

  it('reparte cada dia por forma de pago y cuenta los pedidos', async () => {
    const { servicio } = servicioCon([
      unPago({ monto: 100 }),
      unPago({ idPedido: 2, formaPago: 'CONTRA_ENTREGA', monto: 250 }),
    ]);
    const r = await servicio.ingresosDelPeriodo('dia', '2026-11-23');
    expect(r.porDia).toEqual([
      {
        fecha: '2026-11-23',
        monto: 350,
        pedidos: 2,
        porForma: { TARJETA: 100, TRANSFERENCIA: 0, CONTRA_ENTREGA: 250 },
      },
    ]);
  });

  it('agrega los pedidos sin pagar aunque el periodo no tenga ingresos (2.2.3)', async () => {
    const { servicio } = servicioCon([], [pendiente]);
    const r = await servicio.ingresosDelPeriodo('dia', '2026-11-23');
    expect(r.total).toBe(0);
    expect(r.clientas).toEqual([]);
    expect(r.sinPagar).toEqual([pendiente]);
  });

  it('no deja elegir fechas posteriores a hoy (2.2.2)', async () => {
    const { servicio, repo } = servicioCon([]);
    await expect(servicio.ingresosDelPeriodo('dia', '2099-01-01')).rejects.toThrow(RangoInvalidoError);
    expect(repo.pagosAprobadosEntre).not.toHaveBeenCalled();
  });
});
