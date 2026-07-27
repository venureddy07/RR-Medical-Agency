import bcrypt from 'bcryptjs';
import pool from '../src/config/database.js';

async function resetPassword() {
  const newPassword = 'Admin@123';
  const email = 'admin1@rrmedicals.in';

  console.log(`Hashing new password: "${newPassword}"...`);
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(newPassword, salt);
  console.log('Generated hash:', hash);

  console.log(`Updating database for user "${email}"...`);
  const connection = await pool.getConnection();
  try {
    const [result] = await connection.query(
      'UPDATE users SET password_hash = ? WHERE email = ?',
      [hash, email]
    );
    console.log('Database updated successfully. Rows affected:', result.affectedRows);
  } catch (error) {
    console.error('Database update failed:', error);
  } finally {
    connection.release();
    pool.end();
  }
}

resetPassword();
