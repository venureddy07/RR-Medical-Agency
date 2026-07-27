-- Update schema for RR Medical Agency B2B Discount and Loyalty System

-- 1. Alter CUSTOMERS table
ALTER TABLE customers 
ADD COLUMN customer_type ENUM('REGULAR', 'LOYAL', 'PREMIUM') DEFAULT 'REGULAR',
ADD COLUMN default_discount_percentage DECIMAL(5, 2) DEFAULT 0.00,
ADD COLUMN discount_enabled ENUM('YES', 'NO') DEFAULT 'NO';

-- 2. Alter ORDERS table
ALTER TABLE orders
ADD COLUMN discount_percentage DECIMAL(5, 2) DEFAULT 0.00,
ADD COLUMN discount_amount DECIMAL(10, 2) DEFAULT 0.00,
ADD COLUMN discount_type ENUM('NONE', 'CUSTOMER_DEFAULT', 'ADMIN_MANUAL') DEFAULT 'NONE',
ADD COLUMN discount_applied_by INT DEFAULT NULL,
ADD CONSTRAINT fk_discount_applied_by FOREIGN KEY (discount_applied_by) REFERENCES users(user_id) ON DELETE SET NULL;
