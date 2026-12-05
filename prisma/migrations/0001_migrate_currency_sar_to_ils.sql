-- ==============================================================================
-- FINANCIAL CURRENCY MIGRATION SCRIPT: Saudi Riyal (SAR) -> Israeli Shekel (ILS)
-- Enterprise Defense-In-Depth & Financial Precision Architecture
-- ==============================================================================
--
-- UP MIGRATION:
-- 1. Add currency column to orders table with default 'ILS' (if not exists)
-- 2. Backfill existing orders where currency is null or 'SAR' to 'ILS'
-- 3. Add defaultCurrency and defaultCurrencySymbol columns to site_settings
-- 4. Update default values for new monetary transactions
-- ==============================================================================

-- Add currency column to orders table if not exists (MySQL syntax compatible)
SET @exist := (SELECT COUNT(*) FROM information_schema.columns 
               WHERE table_schema = DATABASE() AND table_name = 'orders' AND column_name = 'currency');
SET @sqlstmt := IF(@exist > 0, 'SELECT "Column currency already exists in orders"', 
               'ALTER TABLE `orders` ADD COLUMN `currency` VARCHAR(10) NOT NULL DEFAULT "ILS"');
PREPARE stmt FROM @sqlstmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Backfill any existing historical orders to ILS
UPDATE `orders` SET `currency` = 'ILS' WHERE `currency` IS NULL OR `currency` = 'SAR' OR `currency` = '';

-- Add defaultCurrency to site_settings table if not exists
SET @exist_curr := (SELECT COUNT(*) FROM information_schema.columns 
                    WHERE table_schema = DATABASE() AND table_name = 'site_settings' AND column_name = 'defaultCurrency');
SET @sqlstmt_curr := IF(@exist_curr > 0, 'SELECT "Column defaultCurrency already exists in site_settings"', 
                     'ALTER TABLE `site_settings` ADD COLUMN `defaultCurrency` VARCHAR(10) NOT NULL DEFAULT "ILS"');
PREPARE stmt_curr FROM @sqlstmt_curr;
EXECUTE stmt_curr;
DEALLOCATE PREPARE stmt_curr;

-- Add defaultCurrencySymbol to site_settings table if not exists
SET @exist_sym := (SELECT COUNT(*) FROM information_schema.columns 
                   WHERE table_schema = DATABASE() AND table_name = 'site_settings' AND column_name = 'defaultCurrencySymbol');
SET @sqlstmt_sym := IF(@exist_sym > 0, 'SELECT "Column defaultCurrencySymbol already exists in site_settings"', 
                    'ALTER TABLE `site_settings` ADD COLUMN `defaultCurrencySymbol` VARCHAR(10) NOT NULL DEFAULT "₪"');
PREPARE stmt_sym FROM @sqlstmt_sym;
EXECUTE stmt_sym;
DEALLOCATE PREPARE stmt_sym;

-- Ensure default currency is set to ILS in CURRENT_SITE_SETTINGS
UPDATE `site_settings`
SET `defaultCurrency` = 'ILS', `defaultCurrencySymbol` = '₪'
WHERE `id` = 'CURRENT_SITE_SETTINGS';

-- ==============================================================================
-- DOWN MIGRATION (REVERSIBLE AUDIT TRAIL):
-- To revert from ILS back to SAR, execute the following statements:
--
-- UPDATE `orders` SET `currency` = 'SAR' WHERE `currency` = 'ILS';
-- UPDATE `site_settings` SET `defaultCurrency` = 'SAR', `defaultCurrencySymbol` = 'ر.س' WHERE `id` = 'CURRENT_SITE_SETTINGS';
-- ALTER TABLE `orders` DROP COLUMN `currency`;
-- ALTER TABLE `site_settings` DROP COLUMN `defaultCurrency`, DROP COLUMN `defaultCurrencySymbol`;
-- ==============================================================================
