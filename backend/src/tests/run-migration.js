import fs from 'fs';
import path from 'path';
import pool from '../config/database.js';

async function runMigration() {
  const sqlFilePath = path.join(process.cwd(), '../database/update_schema_discount.sql');
  console.log('Reading migration SQL from:', sqlFilePath);
  
  const sql = fs.readFileSync(sqlFilePath, 'utf8');
  
  // Split queries by semicolon (ensuring we don't break on inline text)
  const queries = sql
    .split(';')
    .map(q => q.trim())
    .filter(q => q.length > 0 && !q.startsWith('--'));

  console.log(`Found ${queries.length} queries to execute.`);
  
  const connection = await pool.getConnection();
  try {
    for (let i = 0; i < queries.length; i++) {
      console.log(`Executing query ${i + 1}...`);
      await connection.query(queries[i]);
    }
    console.log('Schema migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    connection.release();
    pool.end();
  }
}

runMigration();
