-- CreateTable
CREATE TABLE `SavingsMove` (
    `id` VARCHAR(191) NOT NULL,
    `householdId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `placeId` VARCHAR(191) NOT NULL,
    `savingsAccountId` VARCHAR(191) NOT NULL,
    `direction` VARCHAR(191) NOT NULL,
    `booksAmount` INTEGER NOT NULL,
    `potAmount` INTEGER NOT NULL,
    `quantityMg` BIGINT NOT NULL DEFAULT 0,
    `date` VARCHAR(191) NOT NULL,
    `note` VARCHAR(191) NOT NULL DEFAULT '',
    `placeBalanceAfter` INTEGER NULL,
    `householdCashAfter` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SavingsMove_householdId_date_idx`(`householdId`, `date`),
    INDEX `SavingsMove_placeId_idx`(`placeId`),
    INDEX `SavingsMove_savingsAccountId_idx`(`savingsAccountId`),
    INDEX `SavingsMove_memberId_idx`(`memberId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SavingsMove` ADD CONSTRAINT `SavingsMove_householdId_fkey` FOREIGN KEY (`householdId`) REFERENCES `Household`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SavingsMove` ADD CONSTRAINT `SavingsMove_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `Member`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SavingsMove` ADD CONSTRAINT `SavingsMove_placeId_fkey` FOREIGN KEY (`placeId`) REFERENCES `MoneyPlace`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SavingsMove` ADD CONSTRAINT `SavingsMove_savingsAccountId_fkey` FOREIGN KEY (`savingsAccountId`) REFERENCES `SavingsAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
