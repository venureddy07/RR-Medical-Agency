import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  database: process.env.DB_NAME || 'rr_medical_agency',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test connection
try {
  const connection = await pool.getConnection();
  console.log('Database connected successfully to:', process.env.DB_NAME || 'rr_medical_agency');
  
  // Create contact_messages table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      message_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      business_name VARCHAR(150) NOT NULL,
      phone VARCHAR(20) NOT NULL,
      email VARCHAR(150) NOT NULL,
      message TEXT NOT NULL,
      category VARCHAR(50) NOT NULL,
      priority ENUM('HIGH', 'NORMAL', 'LOW') DEFAULT 'NORMAL',
      status ENUM('NEW', 'READ', 'REPLIED') DEFAULT 'NEW',
      assigned_department VARCHAR(100) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // Dynamic migrations check for pre-existing tables
  const [cols] = await connection.query("SHOW COLUMNS FROM contact_messages");
  const colNames = cols.map(c => c.Field);
  
  if (!colNames.includes('category')) {
    await connection.query("ALTER TABLE contact_messages ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'General Inquiry'");
  }
  if (!colNames.includes('priority')) {
    await connection.query("ALTER TABLE contact_messages ADD COLUMN priority ENUM('HIGH', 'NORMAL', 'LOW') DEFAULT 'NORMAL'");
  }
  if (!colNames.includes('assigned_department')) {
    await connection.query("ALTER TABLE contact_messages ADD COLUMN assigned_department VARCHAR(100) DEFAULT NULL");
  }
  
  console.log('contact_messages table checked/created successfully.');
  
  // Migrate staff table for Delegated Admin Authority
  const [staffCols] = await connection.query("SHOW COLUMNS FROM staff");
  const staffColNames = staffCols.map(c => c.Field);
  
  if (!staffColNames.includes('admin_authority')) {
    await connection.query("ALTER TABLE staff ADD COLUMN admin_authority TINYINT(1) NOT NULL DEFAULT 0");
  }
  if (!staffColNames.includes('delegated_by_name')) {
    await connection.query("ALTER TABLE staff ADD COLUMN delegated_by_name VARCHAR(150) DEFAULT NULL");
  }
  if (!staffColNames.includes('delegated_at')) {
    await connection.query("ALTER TABLE staff ADD COLUMN delegated_at TIMESTAMP NULL DEFAULT NULL");
  }
  
  console.log('staff table updated with Delegated Admin columns.');

  // Seed second SUPER_ADMIN account (ADMIN002) if it does not exist
  const [existingSuper] = await connection.query(
    "SELECT user_id FROM users WHERE email = ?",
    ["admin2@rrmedicals.in"]
  );

  if (existingSuper.length === 0) {
    console.log("Seeding second SUPER_ADMIN account ADMIN002...");
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Admin@123', salt);

    // Check if staff_id = 2 exists
    const [staffCheck] = await connection.query(
      "SELECT staff_id FROM staff WHERE staff_id = 2"
    );

    if (staffCheck.length > 0) {
      await connection.query("SET FOREIGN_KEY_CHECKS = 0");
      await connection.query(
        "UPDATE staff SET staff_id = staff_id + 1 WHERE staff_id >= 2 ORDER BY staff_id DESC"
      );
      await connection.query(
        "UPDATE deliveries SET assigned_staff_id = assigned_staff_id + 1 WHERE assigned_staff_id >= 2"
      );
      await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    }

    const [userResult] = await connection.query(
      `INSERT INTO users (business_id, email, password_hash, role, account_status, email_verified)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['ADMIN002', 'admin2@rrmedicals.in', hash, 'SUPER_ADMIN', 'ACTIVE', 1]
    );
    const userId = userResult.insertId;

    await connection.query(
      `INSERT INTO staff (staff_id, user_id, staff_name, phone, staff_role, status, admin_authority)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [2, userId, 'Admin 2', 'N/A', 'SUPER_ADMIN', 'ACTIVE', 0]
    );

    await connection.query(
      `INSERT INTO activity_logs (user_name, role, module, action, reference_id, description, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['System Migration', 'SUPER_ADMIN', 'Staff', 'Create', 2, 'SUPER_ADMIN account ADMIN002 created.', '127.0.0.1']
    );

    console.log("Second SUPER_ADMIN account ADMIN002 seeded successfully.");
  }
  
  connection.release();
} catch (error) {
  console.error('Error connecting to the database:', error.message);
}

export default pool;
