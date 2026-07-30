-- AlterTable
ALTER TABLE `Customer` ADD COLUMN `stripeCustomerId` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Customer_stripeCustomerId_key` ON `Customer`(`stripeCustomerId`);

-- AlterTable
ALTER TABLE `InspectionSession` ADD COLUMN `detailsConfirmedAt` DATETIME(3) NULL;
