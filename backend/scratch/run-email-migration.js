import fs from 'fs';
import path from 'path';
import pool from '../src/config/database.js';

async function runMigration() {
  const sqlFilePath = path.join(process.cwd(), '../database/update_schema_email_auth.sql');
  console.log('Reading migration SQL from:', sqlFilePath);
  
  const sql = fs.readFileSync(sqlFilePath, 'utf8');
  
  // Clean comments first
  const cleanLines = sql
    .split('\n')
    .map(line => line.trim())
    .filter(line => !line.startsWith('--'))
    .join('\n');

  const queries = cleanLines
    .split(';')
    .map(q => q.trim())
    .filter(q => q.length > 0);

  console.log(`Found ${queries.length} queries to execute.`);
  
  const connection = await pool.getConnection();
  try {
    for (let i = 0; i < queries.length; i++) {
      console.log(`Executing query ${i + 1}...`);
      console.log(`Query text:`, queries[i]);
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
