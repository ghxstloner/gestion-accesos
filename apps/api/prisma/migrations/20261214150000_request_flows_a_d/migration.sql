-- Flujos A–D (Especificación Técnica v3.1, sección 7).
--
-- request_flow_details: canal de recepción (PORTAL / SERVICE_DESK = Mesa de
-- Servicios), verificación de exámenes por el Receptor y datos del escolta
-- interno de los permisos temporales (Flujo D).
-- custody_records.subject_user_id pasa a ser opcional: los proveedores
-- temporales escoltados normalmente no tienen usuario en el SGA y aun así
-- depositan su cédula o pasaporte en la ventanilla.

CREATE TABLE `request_flow_details` (
    `request_id` VARCHAR(191) NOT NULL,
    `intake_channel` VARCHAR(20) NOT NULL DEFAULT 'PORTAL',
    `exam_status` VARCHAR(20) NULL,
    `exam_checked_at` DATETIME(3) NULL,
    `exam_checked_by_user_id` VARCHAR(36) NULL,
    `exam_notes` TEXT NULL,
    `escort_user_id` VARCHAR(36) NULL,
    `escort_name` VARCHAR(200) NULL,
    `escort_identification` VARCHAR(60) NULL,
    `escort_phone` VARCHAR(40) NULL,
    `escort_notified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`request_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `request_flow_details` ADD CONSTRAINT `request_flow_details_request_id_fkey` FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `custody_records` MODIFY `subject_user_id` VARCHAR(36) NULL;
