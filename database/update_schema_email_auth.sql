-- Update schema for B2B Email Verification and Password Reset OTP
USE rr_medical_agency;

-- 1. Alter USERS table to add email verification and OTP columns
ALTER TABLE users 
ADD COLUMN email_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN verification_otp VARCHAR(6) DEFAULT NULL,
ADD COLUMN otp_expiry TIMESTAMP NULL DEFAULT NULL,
ADD COLUMN otp_attempts INT DEFAULT 0,
ADD COLUMN resend_attempts INT DEFAULT 0,
ADD COLUMN last_otp_sent_at TIMESTAMP NULL DEFAULT NULL,
ADD COLUMN password_reset_otp VARCHAR(6) DEFAULT NULL,
ADD COLUMN password_reset_expiry TIMESTAMP NULL DEFAULT NULL,
ADD COLUMN password_reset_attempts INT DEFAULT 0;

-- 2. Alter USERS and CUSTOMERS tables to support PENDING_ADMIN_APPROVAL in enums if needed
-- Wait, to prevent enum errors, let's modify the enum constraints
ALTER TABLE users MODIFY COLUMN account_status ENUM('PENDING', 'VERIFIED', 'ACTIVE', 'BLOCKED', 'PENDING_ADMIN_APPROVAL') DEFAULT 'PENDING';
ALTER TABLE customers MODIFY COLUMN status ENUM('PENDING', 'VERIFIED', 'ACTIVE', 'BLOCKED', 'PENDING_ADMIN_APPROVAL') DEFAULT 'PENDING';
