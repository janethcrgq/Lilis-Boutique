-- CU Administrar Pedidos: motivo de cancelacion, motivo de rechazo y pago reembolsado.

-- AlterTable
ALTER TABLE `Pedido` ADD COLUMN `motivoCancelacion` VARCHAR(300) NULL;

-- AlterTable
ALTER TABLE `Pago` ADD COLUMN `motivoRechazo` VARCHAR(300) NULL,
    MODIFY `estadoPago` ENUM('PENDIENTE', 'APROBADO', 'RECHAZADO', 'CANCELADO', 'REEMBOLSADO') NOT NULL DEFAULT 'PENDIENTE';
