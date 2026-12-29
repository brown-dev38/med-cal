-- The online channel is now one of the online locations instead of a fixed list.
-- AlterTable
ALTER TABLE `activity_bookings` DROP COLUMN `online_platform`,
    ADD COLUMN `meeting_url` VARCHAR(1000) NULL,
    ADD COLUMN `online_location_id` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `activity_bookings` ADD CONSTRAINT `activity_bookings_online_location_id_fkey` FOREIGN KEY (`online_location_id`) REFERENCES `locations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
