-- Update schema for Customer Profile Photo
USE rr_medical_agency;

ALTER TABLE customers
ADD COLUMN profile_photo VARCHAR(255) NULL;
