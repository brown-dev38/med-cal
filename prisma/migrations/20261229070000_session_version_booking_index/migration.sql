-- AlterTable
ALTER TABLE `users` ADD COLUMN `session_version` INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX `activity_bookings_status_end_at_idx` ON `activity_bookings`(`status`, `end_at`);
