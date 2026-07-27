USE rr_medical_agency;

-- Clear existing data (in order of foreign key dependencies)
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE delivery_edges;
TRUNCATE TABLE delivery_nodes;
TRUNCATE TABLE deliveries;
TRUNCATE TABLE staff;
TRUNCATE TABLE notifications;
TRUNCATE TABLE order_status_history;
TRUNCATE TABLE stock_movements;
TRUNCATE TABLE batch_allocations;
TRUNCATE TABLE order_items;
TRUNCATE TABLE orders;
TRUNCATE TABLE batches;
TRUNCATE TABLE medicines;
TRUNCATE TABLE customers;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Seed USERS (all passwords are 'password123' bcrypt hash)
-- Hash: $2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa
INSERT INTO users (user_id, business_id, email, password_hash, role, account_status) VALUES
(1, 'ADMIN001', 'admin1@rrmedicals.in', '$2a$10$YFdRMxgz1fNjSutEsGrXYONI78lR.1vvm5EE8ff9lkpbmFb21tPv6', 'SUPER_ADMIN', 'ACTIVE'),
(2, 'IM1001', 'inventory@rrmedicals.in', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'INVENTORY_MANAGER', 'ACTIVE'),
(3, 'OM1001', 'orders@rrmedicals.in', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'ORDER_MANAGER', 'ACTIVE'),
(4, 'DM1001', 'delivery@rrmedicals.in', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'DELIVERY_MANAGER', 'ACTIVE'),
(5, 'MED001', 'contact@saimedical.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE'),
(6, 'MED002', 'info@cityhospital.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE'),
(7, 'MED003', 'admin@apollohealth.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE'),
(8, 'MED004', 'care@lifelinepharmacy.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE'),
(9, 'MED005', 'orders@metropharma.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE'),
(10, 'MED006', 'buy@wellnesschemist.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE'),
(11, 'MED007', 'hosp@stmarys.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'PENDING'),
(12, 'MED008', 'contact@carefirstmeds.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'VERIFIED'),
(13, 'MED009', 'purchasing@maxhealth.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'BLOCKED'),
(14, 'MED010', 'info@unitypharmacy.com', '$2a$10$CWxH87y3IcwpoPtR7GF7ve01/53rmvbJI0AWxoPmtNpoSX2HyRCPa', 'USER', 'ACTIVE');

-- 2. Seed STAFF
INSERT INTO staff (staff_id, user_id, staff_name, phone, staff_role, status) VALUES
(1, 1, 'RR Admin User', '+91 9999999901', 'SUPER_ADMIN', 'ACTIVE'),
(2, 2, 'Karan Sharma', '+91 9999999902', 'INVENTORY_MANAGER', 'ACTIVE'),
(3, 3, 'Neha Patel', '+91 9999999903', 'ORDER_MANAGER', 'ACTIVE'),
(4, 4, 'Rahul Verma', '+91 9999999904', 'DELIVERY_MANAGER', 'ACTIVE');

-- 3. Seed CUSTOMERS (B2B clients)
INSERT INTO customers (customer_id, user_id, business_name, contact_person, business_type, drug_license_number, gst_number, phone, email, address, city, state, pin_code, status) VALUES
(1, 5, 'Sai Medical Store', 'Vijay Kumar', 'Medical Shop', 'DL-2089542-MS', '07AAAAA1111A1Z1', '+91 9876543210', 'contact@saimedical.com', 'Shop No 14, Main Market, Sector 15', 'Noida', 'Uttar Pradesh', '201301', 'ACTIVE'),
(2, 6, 'City Hospital Pharmacy', 'Dr. Ramesh Gupta', 'Hospital', 'DL-9087532-HP', '07BBBBB2222B2Z2', '+91 9876543211', 'info@cityhospital.com', 'Sector 62, Opp Metro Station', 'Noida', 'Uttar Pradesh', '201301', 'ACTIVE'),
(3, 7, 'Apollo Health Pharmacy', 'Amit Shah', 'Pharmacy', 'DL-4352109-HP', '07CCCCC3333C3Z3', '+91 9876543212', 'admin@apollohealth.com', 'Building 45, Commercial Belt', 'Greater Noida', 'Uttar Pradesh', '201308', 'ACTIVE'),
(4, 8, 'Lifeline Pharmacy', 'Sanjay Dutt', 'Pharmacy', 'DL-8876421-MS', '07DDDDD4444D4Z4', '+91 9876543213', 'care@lifelinepharmacy.com', 'Shop 2, Block C, Sector 18', 'Noida', 'Uttar Pradesh', '201301', 'ACTIVE'),
(5, 9, 'Metro Pharma Wholesale', 'Sunita Rao', 'Pharmacy', 'DL-7734125-MS', '07EEEEE5555E5Z5', '+91 9876543214', 'orders@metropharma.com', 'Plot 92, Industrial Area, Sector 63', 'Noida', 'Uttar Pradesh', '201307', 'ACTIVE'),
(6, 10, 'Wellness Chemist', 'Alok Nath', 'Medical Shop', 'DL-3345671-MS', '07FFFFF6666F6Z6', '+91 9876543215', 'buy@wellnesschemist.com', '120, Ground Floor, Indirapuram', 'Ghaziabad', 'Uttar Pradesh', '201014', 'ACTIVE'),
(7, 11, 'St Marys Hospital Pharmacy', 'Sister Mary', 'Hospital', 'DL-1102948-HP', '07GGGGG7777G7Z7', '+91 9876543216', 'hosp@stmarys.com', 'St Marys Campus, Mariam Nagar', 'Ghaziabad', 'Uttar Pradesh', '201001', 'PENDING'),
(8, 12, 'Care First Medicines', 'John Doe', 'Medical Shop', 'DL-9938472-MS', '07HHHHH8888H8Z8', '+91 9876543217', 'contact@carefirstmeds.com', 'Shop 5, Alpha 1 Plaza', 'Greater Noida', 'Uttar Pradesh', '201308', 'VERIFIED'),
(9, 13, 'Max Health Pharmacy', 'Rajesh Koothrapali', 'Hospital', 'DL-2239485-HP', '07IIIII9999I9Z9', '+91 9876543218', 'purchasing@maxhealth.com', 'Max Square, Sector 126', 'Noida', 'Uttar Pradesh', '201303', 'BLOCKED'),
(10, 14, 'Unity Pharmacy', 'Mohammad Ali', 'Pharmacy', 'DL-4482910-MS', '07JJJJJ0000J0Z0', '+91 9876543219', 'info@unitypharmacy.com', 'Main Road, Kavi Nagar', 'Ghaziabad', 'Uttar Pradesh', '201002', 'ACTIVE');

-- 4. Seed MEDICINES (30 sample medicines)
INSERT INTO medicines (medicine_id, medicine_name, brand_name, manufacturer, category, composition, strength, pack_type, hsn_code, gst_percentage, purchase_price, wholesale_price, minimum_order_quantity, minimum_stock_level, status) VALUES
(1, 'Paracetamol 650mg', 'Dolo 650', 'Micro Labs Ltd', 'Analgesic / Antipyretic', 'Paracetamol 650mg', '650mg', '15 Tablets Strip', '30049011', 12.00, 20.00, 26.50, 50, 100, 'AVAILABLE'),
(2, 'Amoxicillin 500mg', 'Novamox 500', 'Cipla Ltd', 'Antibiotic', 'Amoxicillin 500mg', '500mg', '10 Capsules Strip', '30041010', 12.00, 48.00, 62.00, 30, 80, 'AVAILABLE'),
(3, 'Atorvastatin 10mg', 'Lipivas 10', 'Cipla Ltd', 'Cardiovascular', 'Atorvastatin 10mg', '10mg', '15 Tablets Strip', '30049099', 12.00, 35.00, 47.00, 40, 60, 'AVAILABLE'),
(4, 'Metformin 500mg', 'Glycomet 500', 'USV Private Ltd', 'Anti-diabetic', 'Metformin Hydrochloride 500mg', '500mg', '20 Tablets Strip', '30049085', 12.00, 12.50, 18.00, 100, 150, 'AVAILABLE'),
(5, 'Azithromycin 500mg', 'Azee 500', 'Cipla Ltd', 'Antibiotic', 'Azithromycin 500mg', '500mg', '5 Tablets Strip', '30041090', 12.00, 55.00, 71.00, 20, 50, 'AVAILABLE'),
(6, 'Pantoprazole 40mg', 'Pan 40', 'Alkem Laboratories', 'Gastrointestinal', 'Pantoprazole Sodium 40mg', '40mg', '15 Tablets Strip', '30049099', 12.00, 60.00, 78.00, 50, 100, 'AVAILABLE'),
(7, 'Cetirizine 10mg', 'Alerid 10', 'Cipla Ltd', 'Anti-allergic', 'Cetirizine Hydrochloride 10mg', '10mg', '10 Tablets Strip', '30049099', 12.00, 10.00, 14.50, 100, 120, 'AVAILABLE'),
(8, 'Ibuprofen 400mg', 'Brufen 400', 'Abbott India Ltd', 'Analgesic / NSAID', 'Ibuprofen 400mg', '400mg', '15 Tablets Strip', '30049012', 12.00, 11.00, 15.00, 50, 80, 'AVAILABLE'),
(9, 'Montelukast Levocetirizine', 'Montair LC', 'Cipla Ltd', 'Respiratory', 'Montelukast 10mg + Levocetirizine 5mg', '10mg + 5mg', '10 Tablets Strip', '30049099', 12.00, 110.00, 140.00, 25, 60, 'AVAILABLE'),
(10, 'Amlodipine 5mg', 'Amlopin 5', 'Alliance Pharma', 'Cardiovascular', 'Amlodipine Besylate 5mg', '5mg', '15 Tablets Strip', '30049099', 12.00, 15.00, 21.00, 60, 90, 'AVAILABLE'),
(11, 'Telmisartan 40mg', 'Telma 40', 'Glenmark Pharmaceuticals', 'Cardiovascular', 'Telmisartan 40mg', '40mg', '15 Tablets Strip', '30049099', 12.00, 42.00, 56.00, 40, 80, 'AVAILABLE'),
(12, 'Omeprazole 20mg', 'Omez 20', 'Dr. Reddys Laboratories', 'Gastrointestinal', 'Omeprazole 20mg', '20mg', '15 Capsules Strip', '30049099', 12.00, 25.00, 32.50, 50, 100, 'AVAILABLE'),
(13, 'Clopidogrel 75mg', 'Clopilet 75', 'Sun Pharma Ltd', 'Cardiovascular', 'Clopidogrel Bisulfate 75mg', '75mg', '15 Tablets Strip', '30049099', 12.00, 58.00, 75.00, 30, 50, 'AVAILABLE'),
(14, 'Cough Syrup 100ml', 'Ascoril LS', 'Glenmark Pharmaceuticals', 'Respiratory', 'Levosalbutamol 1mg + Ambroxol 30mg + Guaiphenesin 50mg', '100ml', '1 Bottle', '30049099', 12.00, 52.00, 68.00, 20, 40, 'AVAILABLE'),
(15, 'Calcium Vitamin D3', 'Shelcal 500', 'Torrent Pharmaceuticals', 'Nutritional / Vitamin', 'Calcium Carbonate 1250mg + Vitamin D3 250 IU', '500mg', '15 Tablets Strip', '30049039', 12.00, 45.00, 59.00, 50, 100, 'AVAILABLE'),
(16, 'Multivitamin Capsules', 'Becosules', 'Pfizer Ltd', 'Nutritional / Vitamin', 'Vitamin B-Complex with Vitamin C', 'Standard', '20 Capsules Strip', '30049039', 12.00, 22.00, 29.50, 100, 120, 'AVAILABLE'),
(17, 'Levothyroxine 50mcg', 'Thyronorm 50', 'Abbott India Ltd', 'Hormonal', 'Levothyroxine Sodium 50mcg', '50mcg', '120 Tablets Bottle', '30049099', 12.00, 120.00, 155.00, 10, 30, 'AVAILABLE'),
(18, 'Losartan 50mg', 'Covance 50', 'Sun Pharma Ltd', 'Cardiovascular', 'Losartan Potassium 50mg', '50mg', '15 Tablets Strip', '30049099', 12.00, 38.00, 50.00, 30, 50, 'AVAILABLE'),
(19, 'Diclofenac Gel 30g', 'Voveran Gel', 'Novartis India Ltd', 'Analgesic / Topical', 'Diclofenac Diethylsalicylate 1%', '30g', '1 Tube', '30049019', 12.00, 48.00, 63.00, 25, 45, 'AVAILABLE'),
(20, 'Ciprofloxacin 500mg', 'Cifran 500', 'Sun Pharma Ltd', 'Antibiotic', 'Ciprofloxacin Hydrochloride 500mg', '500mg', '10 Tablets Strip', '30041090', 12.00, 30.00, 41.00, 50, 75, 'AVAILABLE'),
(21, 'Glimepiride 2mg', 'Amaryl 2', 'Sanofi India Ltd', 'Anti-diabetic', 'Glimepiride 2mg', '2mg', '10 Tablets Strip', '30049085', 12.00, 45.00, 58.50, 40, 60, 'AVAILABLE'),
(22, 'Ranitidine 150mg', 'Rantac 150', 'J.B. Chemicals Ltd', 'Gastrointestinal', 'Ranitidine Hydrochloride 150mg', '150mg', '30 Tablets Strip', '30049099', 12.00, 15.00, 22.00, 100, 150, 'AVAILABLE'),
(23, 'Salbutamol Inhaler', 'Asthalin Inhaler', 'Cipla Ltd', 'Respiratory', 'Salbutamol 100mcg per puff', '200 Puffs', '1 Inhaler Can', '30049099', 12.00, 95.00, 125.00, 15, 30, 'AVAILABLE'),
(24, 'Domperidone 10mg', 'Domstal 10', 'Torrent Pharmaceuticals', 'Gastrointestinal', 'Domperidone 10mg', '10mg', '15 Tablets Strip', '30049099', 12.00, 22.00, 29.00, 50, 80, 'AVAILABLE'),
(25, 'Spironolactone 25mg', 'Aldactone 25', 'RPG Life Sciences', 'Cardiovascular', 'Spironolactone 25mg', '25mg', '15 Tablets Strip', '30049099', 12.00, 32.00, 41.50, 30, 50, 'AVAILABLE'),
(26, 'Gabapentin 300mg', 'Gabapin 300', 'Intas Pharmaceuticals', 'Neurological', 'Gabapentin 300mg', '300mg', '10 Tablets Strip', '30049099', 12.00, 85.00, 110.00, 20, 40, 'AVAILABLE'),
(27, 'Folic Acid 5mg', 'Folvite 5', 'Pfizer Ltd', 'Nutritional / Vitamin', 'Folic Acid 5mg', '5mg', '45 Tablets Strip', '30049039', 12.00, 18.00, 25.00, 50, 75, 'AVAILABLE'),
(28, 'Ondansetron 4mg', 'Emeset 4', 'Cipla Ltd', 'Gastrointestinal', 'Ondansetron 4mg', '4mg', '10 Tablets Strip', '30049099', 12.00, 28.00, 36.50, 50, 80, 'AVAILABLE'),
(29, 'ORS Powder 21.8g', 'Electral ORS', 'FDC Ltd', 'Nutritional / Electrolyte', 'Oral Rehydration Salts IP', '21.8g Sachet', '1 Sachet', '30049099', 12.00, 14.00, 18.50, 150, 200, 'AVAILABLE'),
(30, 'Rabeprazole 20mg', 'Razo 20', 'Dr. Reddys Laboratories', 'Gastrointestinal', 'Rabeprazole Sodium 20mg', '20mg', '15 Tablets Strip', '30049099', 12.00, 75.00, 98.00, 40, 60, 'AVAILABLE');

-- 5. Seed BATCHES (Multiple batches per medicine to showcase FEFO MinHeap logic)
-- Note: expiry_date formatted for dynamic FEFO tests
INSERT INTO batches (batch_id, medicine_id, batch_number, quantity, reserved_quantity, manufacturing_date, expiry_date, purchase_date, purchase_price, status) VALUES
-- Medicine 1 (Dolo 650) - 3 Batches
(1, 1, 'DOL-B101', 30, 0, '2025-08-01', '2026-08-15', '2025-08-10', 20.00, 'ACTIVE'), -- Nearest expiry
(2, 1, 'DOL-B102', 100, 0, '2025-10-01', '2027-01-30', '2025-10-15', 20.00, 'ACTIVE'),
(3, 1, 'DOL-B103', 250, 0, '2026-01-01', '2027-07-31', '2026-01-10', 20.00, 'ACTIVE'),

-- Medicine 2 (Novamox 500) - 2 Batches
(4, 2, 'NOV-B201', 15, 0, '2025-06-01', '2026-07-28', '2025-06-10', 48.00, 'ACTIVE'), -- Nearest expiry, low quantity
(5, 2, 'NOV-B202', 120, 0, '2025-09-01', '2027-03-31', '2025-09-12', 48.00, 'ACTIVE'),

-- Medicine 3 (Lipivas 10) - 2 Batches
(6, 3, 'LIP-B301', 40, 0, '2025-04-01', '2026-09-01', '2025-04-10', 35.00, 'ACTIVE'),
(7, 3, 'LIP-B302', 80, 0, '2025-08-01', '2027-02-15', '2025-08-10', 35.00, 'ACTIVE'),

-- Medicine 4 (Glycomet 500) - 3 Batches
(8, 4, 'GLY-B401', 120, 0, '2025-01-01', '2026-06-30', '2025-01-10', 12.50, 'EXPIRED'), -- Expired batch! FEFO must ignore
(9, 4, 'GLY-B402', 200, 0, '2025-07-01', '2026-12-31', '2025-07-15', 12.50, 'ACTIVE'),
(10, 4, 'GLY-B403', 300, 0, '2026-02-01', '2027-08-31', '2026-02-10', 12.50, 'ACTIVE'),

-- Medicine 5 (Azee 500) - 2 Batches
(11, 5, 'AZE-B501', 10, 0, '2025-09-01', '2026-09-15', '2025-09-08', 55.00, 'ACTIVE'),
(12, 5, 'AZE-B502', 90, 0, '2026-01-01', '2027-06-30', '2026-01-12', 55.00, 'ACTIVE'),

-- Medicine 6 (Pan 40) - 3 Batches
(13, 6, 'PAN-B601', 45, 0, '2025-03-01', '2026-07-20', '2025-03-10', 60.00, 'ACTIVE'), -- Nearest expiry
(14, 6, 'PAN-B602', 150, 0, '2025-07-01', '2027-02-28', '2025-07-15', 60.00, 'ACTIVE'),
(15, 6, 'PAN-B603', 200, 0, '2026-01-01', '2027-09-30', '2026-01-10', 60.00, 'ACTIVE'),

-- Medicine 15 (Shelcal 500) - 2 Batches
(16, 15, 'SHE-B1501', 100, 0, '2025-05-01', '2026-10-31', '2025-05-15', 45.00, 'ACTIVE'),
(17, 15, 'SHE-B1502', 150, 0, '2025-09-01', '2027-04-30', '2025-09-12', 45.00, 'ACTIVE'),

-- Medicine 16 (Becosules) - 2 Batches
(18, 16, 'BEC-B1601', 120, 0, '2025-04-01', '2026-08-31', '2025-04-12', 22.00, 'ACTIVE'),
(19, 16, 'BEC-B1602', 150, 0, '2025-08-01', '2027-03-31', '2025-08-10', 22.00, 'ACTIVE');

-- Insert default single batches for remaining medicines
INSERT INTO batches (medicine_id, batch_number, quantity, manufacturing_date, expiry_date, purchase_date, purchase_price) VALUES
(7, 'ALE-B701', 500, '2025-08-01', '2027-08-31', '2025-08-12', 10.00),
(8, 'BRU-B801', 300, '2025-06-01', '2027-06-30', '2025-06-15', 11.00),
(9, 'MON-B901', 200, '2025-07-01', '2027-07-31', '2025-07-15', 110.00),
(10, 'AML-B1001', 400, '2025-09-01', '2027-09-30', '2025-09-10', 15.00),
(11, 'TEL-B1101', 250, '2025-08-01', '2027-08-31', '2025-08-14', 42.00),
(12, 'OME-B1201', 300, '2025-09-01', '2027-09-30', '2025-09-12', 25.00),
(13, 'CLO-B1301', 150, '2025-10-01', '2027-10-31', '2025-10-10', 58.00),
(14, 'ASC-B1401', 120, '2025-11-01', '2027-11-30', '2025-11-15', 52.00),
(17, 'THY-B1701', 80, '2025-08-01', '2027-08-31', '2025-08-10', 120.00),
(18, 'COV-B1801', 150, '2025-09-01', '2027-09-30', '2025-09-12', 38.00),
(19, 'VOV-B1901', 100, '2025-08-01', '2027-08-31', '2025-08-15', 48.00),
(20, 'CIF-B2001', 220, '2025-07-01', '2027-07-31', '2025-07-15', 30.00),
(21, 'AMA-B2101', 180, '2025-09-01', '2027-09-30', '2025-09-10', 45.00),
(22, 'RAN-B2201', 500, '2025-06-01', '2027-06-30', '2025-06-15', 15.00),
(23, 'AST-B2301', 100, '2025-08-01', '2027-08-31', '2025-08-12', 95.00),
(24, 'DOM-B2401', 250, '2025-08-01', '2027-08-31', '2025-08-10', 22.00),
(25, 'ALD-B2501', 150, '2025-09-01', '2027-09-30', '2025-09-12', 32.00),
(26, 'GAB-B2601', 120, '2025-08-01', '2027-08-31', '2025-08-14', 85.00),
(27, 'FOL-B2701', 300, '2025-09-01', '2027-09-30', '2025-09-10', 18.00),
(28, 'EME-B2801', 200, '2025-08-01', '2027-08-31', '2025-08-15', 28.00),
(29, 'ELE-B2901', 600, '2025-09-01', '2027-09-30', '2025-09-12', 14.00),
(30, 'RAZ-B3001', 180, '2025-08-01', '2027-08-31', '2025-08-10', 75.00);

-- Update Medicines totals based on sum of active batches
SET SQL_SAFE_UPDATES = 0;
UPDATE medicines m SET 
  total_stock = (SELECT COALESCE(SUM(quantity), 0) FROM batches b WHERE b.medicine_id = m.medicine_id AND b.status = 'ACTIVE');
SET SQL_SAFE_UPDATES = 1;

-- 8. Seed NOTIFICATIONS (Only non-order system notifications)
INSERT INTO notifications (notification_id, user_id, title, message, type, is_read) VALUES
(1, 1, 'New Account Request', 'Sai Medical Store has requested a B2B business account.', 'INFO', TRUE),
(2, 5, 'Account Approved', 'Welcome! Your business account at RR Medical Agency has been approved.', 'SUCCESS', TRUE),
(3, 1, 'Low Stock Alert', 'Dolo 650 stock level has fallen below threshold of 100 units.', 'WARNING', FALSE),
(6, 1, 'Near Expiry Alert', 'Amoxicillin Batch NOV-B201 is expiring on 2026-07-28.', 'ERROR', FALSE);

-- 9. Seed DELIVERY NODES (Graph vertices)
INSERT INTO delivery_nodes (node_id, node_name, node_type, address) VALUES
(1, 'RR MEDICAL AGENCY', 'WAREHOUSE', 'Plot 4, Wholesale Medicine Market, Sector 11, Noida'),
(2, 'Sai Medical Store', 'MEDICAL_SHOP', 'Shop 14, Main Market, Sector 15, Noida'),
(3, 'City Hospital Pharmacy', 'HOSPITAL', 'Sector 62, Noida'),
(4, 'Apollo Health Pharmacy', 'PHARMACY', 'Sector 18, Noida'),
(5, 'Lifeline Pharmacy', 'PHARMACY', 'Commercial Belt, Greater Noida'),
(6, 'Metro Pharma Wholesale', 'PHARMACY', 'Plot 92, Sector 63, Noida'),
(7, 'Wellness Chemist', 'MEDICAL_SHOP', 'Indirapuram, Ghaziabad'),
(8, 'St Marys Hospital Pharmacy', 'HOSPITAL', 'Mariam Nagar, Ghaziabad'),
(9, 'Unity Pharmacy', 'PHARMACY', 'Kavi Nagar, Ghaziabad'),
(10, 'Care First Medicines', 'MEDICAL_SHOP', 'Alpha 1, Greater Noida');

-- 10. Seed DELIVERY EDGES (Graph links / road connections with distances in KM)
INSERT INTO delivery_edges (source_node_id, destination_node_id, distance_km) VALUES
(1, 2, 4.00),  -- RR -> Sai Medical = 4 km
(1, 3, 10.00), -- RR -> City Hospital = 10 km
(1, 4, 6.00),  -- RR -> Apollo = 6 km
(2, 3, 7.00),  -- Sai Medical -> City Hospital = 7 km
(2, 4, 3.00),  -- Sai Medical -> Apollo = 3 km
(3, 6, 2.00),  -- City Hospital -> Metro = 2 km
(4, 5, 15.00), -- Apollo -> Lifeline = 15 km
(5, 10, 3.00), -- Lifeline -> Care First = 3 km
(6, 7, 5.00),  -- Metro -> Wellness = 5 km
(7, 8, 8.00),  -- Wellness -> St Marys = 8 km
(8, 9, 4.00),  -- St Marys -> Unity = 4 km
(6, 9, 12.00), -- Metro -> Unity = 12 km
(1, 6, 8.00),  -- RR -> Metro = 8 km
(3, 7, 6.00);  -- City Hospital -> Wellness = 6 km


