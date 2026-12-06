import { Injectable, Logger } from '@nestjs/common';
import { Notificador } from '../dominio/notificador';

// Para el prototipo los correos solo se escriben en la consola. Cuando
// haya servicio de correo se cambia el useClass en notificaciones.module.ts.
@Injectable()
export class NotificadorLog implements Notificador {
  private readonly logger = new Logger('Correo');

  async pagoAprobado(idCliente: number, numPedido: string, monto: number) {
    this.logger.log(
      `Clienta ${idCliente}: tu pedido ${numPedido} por $${monto} quedo pagado`,
    );
  }

  async comprobantePreliminar(
    idCliente: number,
    numPedido: string,
    monto: number,
    instrucciones: string,
  ) {
    this.logger.log(
      `Clienta ${idCliente}: pedido ${numPedido} por $${monto}. ${instrucciones}`,
    );
  }

  async pedidoCancelado(idCliente: number, numPedido: string, motivo: string) {
    this.logger.log(
      `Clienta ${idCliente}: tu pedido ${numPedido} se cancelo. Motivo: ${motivo}`,
    );
  }

  async pagoRechazado(
    idCliente: number,
    numPedido: string,
    motivo: string,
    fechaLimitePago: Date | null,
  ) {
    const limite = fechaLimitePago
      ? ` Tienes hasta el ${fechaLimitePago.toLocaleString('es-MX', { timeZone: 'America/Hermosillo' })} para subir otro comprobante.`
      : '';
    this.logger.log(
      `Clienta ${idCliente}: rechazamos el comprobante de tu pedido ${numPedido}. Motivo: ${motivo}.${limite}`,
    );
  }

  async comprobanteCompra(idCliente: number, numPedido: string, total: number) {
    this.logger.log(
      `Clienta ${idCliente}: comprobante de compra del pedido ${numPedido} por $${total}. Gracias por tu compra`,
    );
  }

  async nuevoPedido(numPedido: string, total: number, metodoEntrega: string) {
    this.logger.log(
      `Boutique: nuevo pedido ${numPedido} por $${total} (${metodoEntrega})`,
    );
  }
}
