import db from '../src/config/database.js';

async function showFKs() {
  try {
    const [rows] = await db.query(`
      SELECT 
        TABLE_NAME, 
        COLUMN_NAME, 
        CONSTRAINT_NAME, 
        REFERENCED_TABLE_NAME, 
        REFERENCED_COLUMN_NAME
      FROM 
        INFORMATION_SCHEMA.KEY_COLUMN_USAGE
      WHERE 
        REFERENCED_TABLE_SCHEMA = 'rr_medical_agency' 
        AND REFERENCED_TABLE_NAME = 'staff'
    `);
    console.log("FOREIGN KEYS ON STAFF TABLE:");
    console.log(rows);
  } catch (err) {
    console.error(err);
  } finally {
    db.end();
  }
}

showFKs();
