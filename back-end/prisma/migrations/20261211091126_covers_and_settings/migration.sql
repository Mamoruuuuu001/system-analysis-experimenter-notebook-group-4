-- AlterTable
ALTER TABLE `Project` ADD COLUMN `coverImage` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `User` ADD COLUMN `settings` JSON NULL,
    ADD COLUMN `telegramBotName` VARCHAR(191) NULL,
    ADD COLUMN `telegramChats` JSON NULL,
    ADD COLUMN `telegramToken` TEXT NULL;
