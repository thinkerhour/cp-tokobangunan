-- ============================================================
-- Migration: Sistem Toko Bangunan
-- Database  : db_toko_bangunan
-- Charset   : utf8mb4 / utf8mb4_unicode_ci
-- Created   : 2026-11-12
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';

-- ============================================================
-- 1. users
-- ============================================================
CREATE TABLE IF NOT EXISTS `users` (
  `id`            INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  `username`      VARCHAR(50)       NOT NULL,
  `password_hash` VARCHAR(255)      NOT NULL,
  `full_name`     VARCHAR(100)      NOT NULL,
  `role`          ENUM('owner','karyawan') NOT NULL DEFAULT 'karyawan',
  `is_active`     TINYINT(1)        NOT NULL DEFAULT 1,
  `created_at`    DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. activity_logs
-- ============================================================
CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    INT UNSIGNED    NOT NULL,
  `action`     VARCHAR(100)    NOT NULL,
  `details`    JSON            NULL,
  `ip_address` VARCHAR(45)     NULL,
  `created_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_logs_user_id` (`user_id`),
  CONSTRAINT `fk_activity_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 3. categories
-- ============================================================
CREATE TABLE IF NOT EXISTS `categories` (
  `id`          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `code`        VARCHAR(10)   NOT NULL,
  `name`        VARCHAR(100)  NOT NULL,
  `description` TEXT          NULL,
  `created_at`  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 4. units
-- ============================================================
CREATE TABLE IF NOT EXISTS `units` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code`       VARCHAR(10)  NOT NULL,
  `name`       VARCHAR(50)  NOT NULL,
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_units_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 5. products
-- ============================================================
CREATE TABLE IF NOT EXISTS `products` (
  `id`               INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `code`             VARCHAR(20)     NOT NULL,
  `name`             VARCHAR(150)    NOT NULL,
  `category_id`      INT UNSIGNED    NOT NULL,
  `base_unit_id`     INT UNSIGNED    NOT NULL,
  `stock`            DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
  `min_stock_alert`  DECIMAL(12,2)   NOT NULL DEFAULT 5.00,
  `is_active`        TINYINT(1)      NOT NULL DEFAULT 1,
  `created_at`       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_products_code` (`code`),
  KEY `idx_products_category_id` (`category_id`),
  KEY `idx_products_base_unit_id` (`base_unit_id`),
  CONSTRAINT `fk_products_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_products_base_unit` FOREIGN KEY (`base_unit_id`) REFERENCES `units` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 6. product_units
-- ============================================================
CREATE TABLE IF NOT EXISTS `product_units` (
  `id`                INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `product_id`        INT UNSIGNED   NOT NULL,
  `unit_id`           INT UNSIGNED   NOT NULL,
  `conversion_factor` DECIMAL(10,4)  NOT NULL DEFAULT 1.0000,
  `sell_price`        DECIMAL(14,2)  NOT NULL DEFAULT 0.00,
  `is_base_unit`      TINYINT(1)     NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_product_units_product_unit` (`product_id`, `unit_id`),
  KEY `idx_product_units_unit_id` (`unit_id`),
  CONSTRAINT `fk_product_units_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_product_units_unit`    FOREIGN KEY (`unit_id`)    REFERENCES `units` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 7. suppliers
-- ============================================================
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id`             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code`           VARCHAR(10)  NOT NULL,
  `name`           VARCHAR(150) NOT NULL,
  `contact_person` VARCHAR(100) NULL,
  `phone`          VARCHAR(20)  NULL,
  `address`        TEXT         NULL,
  `is_active`      TINYINT(1)   NOT NULL DEFAULT 1,
  `created_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_suppliers_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 8. purchases
-- ============================================================
CREATE TABLE IF NOT EXISTS `purchases` (
  `id`              INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `invoice_number`  VARCHAR(30)    NOT NULL,
  `supplier_id`     INT UNSIGNED   NOT NULL,
  `user_id`         INT UNSIGNED   NOT NULL,
  `purchase_date`   DATE           NOT NULL,
  `shipping_cost`   DECIMAL(14,2)  NOT NULL DEFAULT 0.00,
  `tax_amount`      DECIMAL(14,2)  NOT NULL DEFAULT 0.00,
  `grand_total`     DECIMAL(15,2)  NOT NULL DEFAULT 0.00,
  `attachment_path` VARCHAR(255)   NULL,
  `notes`           TEXT           NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_purchases_invoice` (`invoice_number`),
  KEY `idx_purchases_supplier_id` (`supplier_id`),
  KEY `idx_purchases_user_id` (`user_id`),
  CONSTRAINT `fk_purchases_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_purchases_user`     FOREIGN KEY (`user_id`)     REFERENCES `users` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 9. purchase_items
-- ============================================================
CREATE TABLE IF NOT EXISTS `purchase_items` (
  `id`                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `purchase_id`       INT UNSIGNED    NOT NULL,
  `product_id`        INT UNSIGNED    NOT NULL,
  `unit_id`           INT UNSIGNED    NOT NULL,
  `quantity`          DECIMAL(10,2)   NOT NULL,
  `conversion_factor` DECIMAL(10,4)   NOT NULL DEFAULT 1.0000,
  `purchase_price`    DECIMAL(14,2)   NOT NULL DEFAULT 0.00,
  `subtotal`          DECIMAL(15,2)   NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `idx_purchase_items_purchase_id` (`purchase_id`),
  KEY `idx_purchase_items_product_id`  (`product_id`),
  KEY `idx_purchase_items_unit_id`     (`unit_id`),
  CONSTRAINT `fk_purchase_items_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_purchase_items_product`  FOREIGN KEY (`product_id`)  REFERENCES `products` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_purchase_items_unit`     FOREIGN KEY (`unit_id`)     REFERENCES `units` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 10. stock_adjustments
-- ============================================================
CREATE TABLE IF NOT EXISTS `stock_adjustments` (
  `id`              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  `product_id`      INT UNSIGNED     NOT NULL,
  `user_id`         INT UNSIGNED     NOT NULL,
  `adjustment_type` ENUM('in','out','set') NOT NULL,
  `quantity`        DECIMAL(10,2)    NOT NULL,
  `quantity_before` DECIMAL(12,2)    NOT NULL DEFAULT 0.00,
  `quantity_after`  DECIMAL(12,2)    NOT NULL DEFAULT 0.00,
  `reason`          VARCHAR(255)     NULL,
  `adjustment_date` DATETIME         NOT NULL,
  `created_at`      DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_stock_adj_product_id` (`product_id`),
  KEY `idx_stock_adj_user_id`    (`user_id`),
  CONSTRAINT `fk_stock_adj_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_stock_adj_user`    FOREIGN KEY (`user_id`)    REFERENCES `users` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 11. customers
-- ============================================================
CREATE TABLE IF NOT EXISTS `customers` (
  `id`                       INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `code`                     VARCHAR(10)    NOT NULL,
  `name`                     VARCHAR(150)   NOT NULL,
  `phone`                    VARCHAR(20)    NULL,
  `address`                  TEXT           NULL,
  `default_discount_percent` DECIMAL(5,2)   NOT NULL DEFAULT 0.00,
  `created_at`               DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`               DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_customers_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 12. sales
-- ============================================================
CREATE TABLE IF NOT EXISTS `sales` (
  `id`               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `invoice_number`   VARCHAR(30)     NOT NULL,
  `transaction_date` DATETIME        NOT NULL,
  `user_id`          INT UNSIGNED    NOT NULL,
  `customer_id`      INT UNSIGNED    NULL,
  `subtotal`         DECIMAL(15,2)   NOT NULL DEFAULT 0.00,
  `discount_total`   DECIMAL(15,2)   NOT NULL DEFAULT 0.00,
  `grand_total`      DECIMAL(15,2)   NOT NULL DEFAULT 0.00,
  `status`           ENUM('completed','canceled') NOT NULL DEFAULT 'completed',
  `notes`            TEXT            NULL,
  `created_at`       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sales_invoice` (`invoice_number`),
  KEY `idx_sales_user_id`      (`user_id`),
  KEY `idx_sales_customer_id`  (`customer_id`),
  KEY `idx_sales_trans_date`   (`transaction_date`),
  CONSTRAINT `fk_sales_user`     FOREIGN KEY (`user_id`)     REFERENCES `users` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_sales_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 13. sale_items
-- ============================================================
CREATE TABLE IF NOT EXISTS `sale_items` (
  `id`              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sale_id`         BIGINT UNSIGNED NOT NULL,
  `product_id`      INT UNSIGNED    NOT NULL,
  `product_unit_id` INT UNSIGNED    NOT NULL,
  `quantity`        DECIMAL(10,2)   NOT NULL,
  `unit_price`      DECIMAL(14,2)   NOT NULL DEFAULT 0.00,
  `cost_price`      DECIMAL(14,2)   NOT NULL DEFAULT 0.00,
  `discount_item`   DECIMAL(14,2)   NOT NULL DEFAULT 0.00,
  `subtotal`        DECIMAL(15,2)   NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `idx_sale_items_sale_id`         (`sale_id`),
  KEY `idx_sale_items_product_id`      (`product_id`),
  KEY `idx_sale_items_product_unit_id` (`product_unit_id`),
  CONSTRAINT `fk_sale_items_sale`         FOREIGN KEY (`sale_id`)         REFERENCES `sales` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_sale_items_product`      FOREIGN KEY (`product_id`)      REFERENCES `products` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_sale_items_product_unit` FOREIGN KEY (`product_unit_id`) REFERENCES `product_units` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 14. payments
-- ============================================================
CREATE TABLE IF NOT EXISTS `payments` (
  `id`                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sale_id`             BIGINT UNSIGNED NOT NULL,
  `payment_method`      ENUM('tunai','transfer') NOT NULL DEFAULT 'tunai',
  `amount_paid`         DECIMAL(15,2)   NOT NULL DEFAULT 0.00,
  `change_amount`       DECIMAL(15,2)   NOT NULL DEFAULT 0.00,
  `transfer_proof_path` VARCHAR(255)    NULL,
  `payment_date`        DATETIME        NOT NULL,
  `created_at`          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_payments_sale_id` (`sale_id`),
  CONSTRAINT `fk_payments_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 15. purchase_returns
-- ============================================================
CREATE TABLE IF NOT EXISTS `purchase_returns` (
  `id`                INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `return_number`     VARCHAR(30)   NOT NULL,
  `purchase_id`       INT UNSIGNED  NULL,
  `supplier_id`       INT UNSIGNED  NOT NULL,
  `product_id`        INT UNSIGNED  NOT NULL,
  `unit_id`           INT UNSIGNED  NOT NULL,
  `user_id`           INT UNSIGNED  NOT NULL,
  `quantity`          DECIMAL(10,2) NOT NULL,
  `conversion_factor` DECIMAL(10,4) NOT NULL DEFAULT 1.0000,
  `refund_amount`     DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  `reason`            VARCHAR(255)  NOT NULL,
  `return_date`       DATE          NOT NULL,
  `status`            ENUM('completed','canceled') NOT NULL DEFAULT 'completed',
  `created_at`        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_purchase_returns_number` (`return_number`),
  KEY `idx_pr_supplier` (`supplier_id`),
  KEY `idx_pr_product` (`product_id`),
  CONSTRAINT `fk_pr_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_product`  FOREIGN KEY (`product_id`)  REFERENCES `products` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_unit`     FOREIGN KEY (`unit_id`)     REFERENCES `units` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_user`     FOREIGN KEY (`user_id`)     REFERENCES `users` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- SEED DATA
-- ============================================================

-- ---- users (default password: owner123 / karyawan123) ----
INSERT INTO `users` (`username`, `password_hash`, `full_name`, `role`, `is_active`) VALUES
('owner',    '$2b$10$.7z35jzcXJo4tXyMwLhg3eKlSuRlmYwfiV84Q0h1cFQRbitB3k2oC', 'Tony Noviana Wijaya', 'owner',    1),
('karyawan1','$2b$10$hW7xS8M0h1johMyMlkhDJ.z4OUU69OP1DVCqFBAlAvnDcGzofj.6K', 'Siti Aminah',         'karyawan', 1);

-- ---- categories ----
INSERT INTO `categories` (`code`, `name`, `description`) VALUES
('BK', 'Bahan Kasaran',      'Bahan bangunan kasaran seperti semen, pasir, bata'),
('BH', 'Bahan Halusan',      'Bahan bangunan halusan seperti keramik, granit'),
('CP', 'Cat & Pelapis',      'Cat tembok, cat besi, waterproofing, dan pelapis'),
('SP', 'Sanitary & Pipa',    'Pipa, kloset, wastafel, dan aksesoris sanitasi'),
('AA', 'Alat & Aksesoris',   'Alat bangunan dan aksesoris pendukung konstruksi');

-- ---- units ----
INSERT INTO `units` (`code`, `name`) VALUES
('SAK',    'Sak'),
('KG',     'Kg'),
('BTG',    'Batang'),
('MTR',    'Meter'),
('PCS',    'Pcs'),
('DUS',    'Dus'),
('GLN',    'Galon'),
('PAIL',   'Pail'),
('KBK',    'Kubik'),
('LBR',    'Lembar'),
('ROL',    'Rol'),
('KRG',    'Karung'),
('BGKS',   'Bungkus');

-- ---- products ----
-- category IDs: BK=1, BH=2, CP=3, SP=4, AA=5
-- unit IDs:     SAK=1,KG=2,BTG=3,MTR=4,PCS=5,DUS=6,GLN=7,PAIL=8,KBK=9,LBR=10,ROL=11,KRG=12,BGKS=13
INSERT INTO `products` (`code`, `name`, `category_id`, `base_unit_id`, `stock`, `min_stock_alert`, `is_active`) VALUES
('PRD-001', 'Semen Portland 40kg',     1, 1,  100.00, 10.00, 1),  -- base: SAK
('PRD-002', 'Pasir Beton',             1, 9,   50.00,  5.00, 1),  -- base: Kubik
('PRD-003', 'Bata Merah',              1, 5, 5000.00,500.00, 1),  -- base: Pcs
('PRD-004', 'Keramik Lantai 60x60',    2, 6,  200.00, 20.00, 1),  -- base: Dus
('PRD-005', 'Cat Tembok 25kg',         3, 8,   50.00,  5.00, 1),  -- base: Pail
('PRD-006', 'Besi Beton 10mm 12m',     1, 3,  300.00, 30.00, 1),  -- base: Batang
('PRD-007', 'Pipa PVC 4 inch',         4, 3,  150.00, 15.00, 1),  -- base: Batang
('PRD-008', 'Kabel Listrik NYM 2x1.5', 5, 11,  80.00, 10.00, 1),  -- base: Rol
('PRD-009', 'Genteng Beton',           1, 5, 3000.00,200.00, 1),  -- base: Pcs
('PRD-010', 'Triplek 9mm 122x244',     1, 10,  120.00, 10.00, 1); -- base: Lembar

-- ---- product_units ----
-- Semen Portland (PRD-001, id=1): SAK(base), KG
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(1, 1, 1.0000,  75000.00, 1),  -- SAK  base
(1, 2, 0.0250,   2000.00, 0);  -- KG   (1 SAK = 40 KG → 1 KG = 1/40 SAK)

-- Pasir Beton (PRD-002, id=2): Kubik(base)
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(2, 9, 1.0000, 300000.00, 1);  -- KBK base

-- Bata Merah (PRD-003, id=3): Pcs(base), Karung
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(3, 5,  1.0000,    700.00, 1),  -- PCS base
(3, 12, 500.0000, 350000.00, 0); -- Karung = 500 bata

-- Keramik Lantai (PRD-004, id=4): Dus(base), Lembar
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(4, 6,  1.0000, 185000.00, 1),  -- DUS base  (1 dus ≈ 4 lembar)
(4, 10, 0.2500,  47000.00, 0);  -- LBR

-- Cat Tembok (PRD-005, id=5): Pail(base), Galon
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(5, 8, 1.0000, 320000.00, 1),  -- PAIL base
(5, 7, 0.2000,  65000.00, 0);  -- GLN (1 pail = 5 galon)

-- Besi Beton (PRD-006, id=6): Batang(base)
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(6, 3, 1.0000, 95000.00, 1);   -- BTG base

-- Pipa PVC (PRD-007, id=7): Batang(base)
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(7, 3, 1.0000, 55000.00, 1);   -- BTG base

-- Kabel Listrik (PRD-008, id=8): Rol(base), Meter
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(8, 11, 1.0000, 580000.00, 1),  -- ROL base (50m)
(8,  4, 0.0200,  12000.00, 0);  -- MTR

-- Genteng Beton (PRD-009, id=9): Pcs(base)
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(9, 5, 1.0000, 4500.00, 1);    -- PCS base

-- Triplek (PRD-010, id=10): Lembar(base)
INSERT INTO `product_units` (`product_id`, `unit_id`, `conversion_factor`, `sell_price`, `is_base_unit`) VALUES
(10, 10, 1.0000, 145000.00, 1); -- LBR base

-- ---- suppliers ----
INSERT INTO `suppliers` (`code`, `name`, `contact_person`, `phone`, `address`, `is_active`) VALUES
('SUP-001', 'CV Maju Jaya Bangunan',  'Budi Santoso',   '081234567890', 'Jl. Raya Industri No.12, Kota A', 1),
('SUP-002', 'PT Sumber Bahan Prima',  'Dewi Rahayu',    '089876543210', 'Jl. Pahlawan No.55, Kota B',      1);

-- ---- purchases (2 transaksi untuk riwayat & komparasi harga) ----
INSERT INTO `purchases` (`invoice_number`, `supplier_id`, `user_id`, `purchase_date`, `shipping_cost`, `tax_amount`, `grand_total`, `notes`) VALUES
('PO-2026-0001', 1, 1, '2026-11-10', 75000.00, 0.00, 10250000.00, 'Pembelian stok awal bulan November'),
('PO-2026-0002', 2, 2, '2026-11-24', 50000.00, 0.00,  5350000.00, 'Restock semen & besi beton dari supplier kedua');

INSERT INTO `purchase_items` (`purchase_id`, `product_id`, `unit_id`, `quantity`, `conversion_factor`, `purchase_price`, `subtotal`) VALUES
(1, 1, 1, 100.00, 1.0000, 68000.00,  6800000.00),  -- 100 Sak Semen
(1, 6, 3,  36.00, 1.0000, 93750.00,  3375000.00),  -- 36 Batang Besi Beton
(2, 1, 1,  50.00, 1.0000, 69500.00,  3475000.00),  -- 50 Sak Semen (SUP-002)
(2, 6, 3,  20.00, 1.0000, 91250.00,  1825000.00);  -- 20 Batang Besi Beton (SUP-002)

-- ---- customers (diperlukan untuk contoh penjualan) ----
INSERT INTO `customers` (`code`, `name`, `phone`, `address`, `default_discount_percent`) VALUES
('CST-001', 'Bapak Ahmad Fauzi', '082233445566', 'Jl. Melati No.3, Kota A', 0.00);

-- ---- sales ----
INSERT INTO `sales` (`invoice_number`, `transaction_date`, `user_id`, `customer_id`, `subtotal`, `discount_total`, `grand_total`, `status`, `notes`) VALUES
('INV-2026-0001', '2026-11-12 10:30:00', 2, 1, 755000.00, 0.00, 755000.00, 'completed', 'Pembelian keramik dan semen');

-- sale_items
-- product_unit_id: SAK semen = id 1 (first inserted), Keramik DUS = id 7
-- Using subquery-safe approach with direct IDs (product_unit id sequence):
-- product_units inserted order: (1,1),(1,2),(2,9),(3,5),(3,12),(4,6),(4,10),(5,8),(5,7),(6,3),(7,3),(8,11),(8,4),(9,5),(10,10)
-- id: 1=semen-SAK, 6=keramik-DUS
INSERT INTO `sale_items` (`sale_id`, `product_id`, `product_unit_id`, `quantity`, `unit_price`, `cost_price`, `discount_item`, `subtotal`) VALUES
(1, 1,  1, 5.00, 75000.00, 68000.00, 0.00, 375000.00),  -- 5 Sak Semen
(1, 4,  6, 2.00,190000.00,160000.00, 0.00, 380000.00);  -- 2 Dus Keramik

-- ---- payments ----
INSERT INTO `payments` (`sale_id`, `payment_method`, `amount_paid`, `change_amount`, `transfer_proof_path`, `payment_date`) VALUES
(1, 'tunai', 800000.00, 45000.00, NULL, '2026-11-12 10:31:00');

-- ============================================================
-- Done
-- ============================================================
