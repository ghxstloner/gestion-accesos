-- Flow (RR.HH. de AITSA) employee sync.
--
-- Collaborators are synchronised from the HR system "Flow" (Integration API,
-- `GET /api/v1/integration/employees`). `external_source` = 'FLOW' and
-- `external_employee_id` = Flow `employee_number` (ficha) form the match key
-- for upserts. Users created manually keep these columns NULL until the sync
-- links them by cédula.

ALTER TABLE `users`
  ADD COLUMN `external_source` VARCHAR(20) NULL,
  ADD COLUMN `external_employee_id` VARCHAR(60) NULL,
  ADD COLUMN `external_synced_at` DATETIME(3) NULL;

CREATE UNIQUE INDEX `users_external_source_external_employee_id_key` ON `users`(`external_source`, `external_employee_id`);
