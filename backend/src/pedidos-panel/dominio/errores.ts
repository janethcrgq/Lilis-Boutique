import { ConflictoError, NoEncontradoError } from '../../comun/errores';

export class PedidoNoEncontradoError extends NoEncontradoError {
  constructor() {
    super('No encontramos ese pedido');
  }
}

// 2.2.4: no hay un pago contra entrega PENDIENTE con ese folio.
export class FolioNoEncontradoError extends NoEncontradoError {
  constructor() {
    super('No hay un pago pendiente con ese folio');
  }
}

// 2.2.8
export class PedidoNoCancelableError extends ConflictoError {
  constructor() {
    super('Este pedido ya no se puede cancelar');
  }
}

// 2.2.5: "Entregar" solo es para pedidos que se recogen en la boutique.
export class NoSeRecogeEnBoutiqueError extends ConflictoError {
  constructor() {
    super('Este pedido se envia a domicilio; registra la entrega en Gestionar envio');
  }
}
