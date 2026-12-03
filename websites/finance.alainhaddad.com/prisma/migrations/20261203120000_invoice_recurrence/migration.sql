-- AlterTable
ALTER TABLE `Invoice` ADD COLUMN `recurrence` VARCHAR(191) NOT NULL DEFAULT 'NONE';

-- CreateTable
CREATE TABLE `InvoiceRenewal` (
    `id` VARCHAR(191) NOT NULL,
    `householdId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `sourceInvoiceId` VARCHAR(191) NOT NULL,
    `nextDate` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `issuedInvoiceId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `InvoiceRenewal_sourceInvoiceId_key`(`sourceInvoiceId`),
    INDEX `InvoiceRenewal_householdId_status_nextDate_idx`(`householdId`, `status`, `nextDate`),
    INDEX `InvoiceRenewal_customerId_idx`(`customerId`),
    INDEX `InvoiceRenewal_issuedInvoiceId_idx`(`issuedInvoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `InvoiceRenewal` ADD CONSTRAINT `InvoiceRenewal_householdId_fkey` FOREIGN KEY (`householdId`) REFERENCES `Household`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceRenewal` ADD CONSTRAINT `InvoiceRenewal_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceRenewal` ADD CONSTRAINT `InvoiceRenewal_sourceInvoiceId_fkey` FOREIGN KEY (`sourceInvoiceId`) REFERENCES `Invoice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceRenewal` ADD CONSTRAINT `InvoiceRenewal_issuedInvoiceId_fkey` FOREIGN KEY (`issuedInvoiceId`) REFERENCES `Invoice`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
