-- AlterTable
ALTER TABLE `activity_bookings` ADD COLUMN `online_platform` ENUM('ZOOM', 'MS_TEAMS', 'OTHER') NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `all_units` BOOLEAN NOT NULL DEFAULT false;

-- Role renamed from "นักวิชาการ" to "เจ้าหน้าที่"; a name already edited is kept.
UPDATE `roles` SET `name` = 'เจ้าหน้าที่ประจำงาน' WHERE `code` = 'OFFICER' AND `name` = 'นักวิชาการประจำงาน';
