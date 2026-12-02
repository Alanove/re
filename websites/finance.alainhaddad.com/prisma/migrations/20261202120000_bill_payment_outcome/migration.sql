-- AlterTable
ALTER TABLE `BillPayment` ADD COLUMN `outcome` VARCHAR(191) NOT NULL DEFAULT 'CHARGED';

-- Bill payments were dated on the bill's due day, which can be after the day they were paid.
-- Those expenses already left the account but stayed out of Activity until the due day.
-- Move each one back to the day it was paid.
UPDATE `Expense` AS e
INNER JOIN `BillPayment` AS bp ON bp.`id` = e.`billPaymentId`
SET e.`date` = DATE_FORMAT(bp.`paidAt`, '%Y-%m-%d')
WHERE e.`date` > DATE_FORMAT(bp.`paidAt`, '%Y-%m-%d');
