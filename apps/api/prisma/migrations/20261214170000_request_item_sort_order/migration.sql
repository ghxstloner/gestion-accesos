-- Keep participants, vehicles and equipment in the order they were entered
-- (official form rows, exports and the request detail).
ALTER TABLE `request_participants` ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 0;
ALTER TABLE `request_vehicles` ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 0;
ALTER TABLE `request_equipment` ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 0;
