import bcrypt from 'bcryptjs';
import db from '../src/config/database.js';

async function runMigration() {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    console.log("Checking if email admin2@rrmedicals.in already exists...");
    const [existing] = await connection.query(
      "SELECT user_id FROM users WHERE email = ?",
      ["admin2@rrmedicals.in"]
    );

    if (existing.length > 0) {
      console.log("Error: User with email admin2@rrmedicals.in already exists. Aborting migration.");
      await connection.rollback();
      return;
    }

    // 1. Generate bcrypt hash for Admin@123
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Admin@123', salt);
    console.log("Generated bcrypt hash:", hash);

    // 2. Check if staff_id = 2 exists
    const [staffCheck] = await connection.query(
      "SELECT staff_id FROM staff WHERE staff_id = 2"
    );

    if (staffCheck.length > 0) {
      console.log("Account ID 2 (staff_id = 2) already exists. Performing sequential shift...");
      
      // Temporarily disable foreign keys
      await connection.query("SET FOREIGN_KEY_CHECKS = 0");

      // Shift staff table IDs
      await connection.query(
        "UPDATE staff SET staff_id = staff_id + 1 WHERE staff_id >= 2 ORDER BY staff_id DESC"
      );

      // Shift deliveries table assigned_staff_id
      await connection.query(
        "UPDATE deliveries SET assigned_staff_id = assigned_staff_id + 1 WHERE assigned_staff_id >= 2"
      );

      // Re-enable foreign keys
      await connection.query("SET FOREIGN_KEY_CHECKS = 1");

      console.log("Sequential shift completed successfully.");
    } else {
      console.log("staff_id = 2 is vacant. No shift needed.");
    }

    // 3. Insert into users table
    const [userResult] = await connection.query(
      `INSERT INTO users (business_id, email, password_hash, role, account_status, email_verified)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['ADMIN002', 'admin2@rrmedicals.in', hash, 'SUPER_ADMIN', 'ACTIVE', 1]
    );
    const userId = userResult.insertId;
    console.log(`Inserted into users. New user_id: ${userId}`);

    // 4. Insert into staff table
    await connection.query(
      `INSERT INTO staff (staff_id, user_id, staff_name, phone, staff_role, status, admin_authority)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [2, userId, 'Admin 2', 'N/A', 'SUPER_ADMIN', 'ACTIVE', 0]
    );
    console.log("Inserted into staff with staff_id = 2.");

    // 5. Insert into activity_logs table
    await connection.query(
      `INSERT INTO activity_logs (user_name, role, module, action, reference_id, description, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['System Migration', 'SUPER_ADMIN', 'Staff', 'Create', 2, 'SUPER_ADMIN account ADMIN002 created.', '127.0.0.1']
    );
    console.log("Recorded activity log entry.");

    await connection.commit();
    console.log("Transaction committed successfully. Migration complete.");

  } catch (err) {
    await connection.rollback();
    console.error("Migration failed:", err);
  } finally {
    connection.release();
    db.end();
  }
}

runMigration();
