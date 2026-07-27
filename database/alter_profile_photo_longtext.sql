USE rr_medical_agency;

ALTER TABLE staff MODIFY COLUMN profile_photo LONGTEXT NULL;
ALTER TABLE customers MODIFY COLUMN profile_photo LONGTEXT NULL;
