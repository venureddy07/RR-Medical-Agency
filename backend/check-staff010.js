import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function run() {
  try {
    const [byId] = await pool.query("SELECT * FROM users WHERE business_id = 'STAFF010'");
    console.log("Users with business_id = 'STAFF010':", byId);
    
    const [byEmail] = await pool.query("SELECT * FROM users WHERE email = 'accounts@rrmedicals.in'");
    console.log("Users with email = 'accounts@rrmedicals.in':", byEmail);
  } catch (error) {
    console.error("Error:", error);
  } finally {
    await pool.end();
  }
}

run();
