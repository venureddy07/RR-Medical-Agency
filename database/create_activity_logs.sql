-- Create Activity Logs Table for RR Medical Agency Audit Trail
USE rr_medical_agency;

CREATE TABLE IF NOT EXISTS activity_logs (
  log_id INT AUTO_INCREMENT PRIMARY KEY,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  user_id INT NULL,
  user_name VARCHAR(100) NULL,
  role VARCHAR(50) NULL,
  module VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,
  reference_id VARCHAR(50) NULL,
  description TEXT NOT NULL,
  ip_address VARCHAR(50) NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);
