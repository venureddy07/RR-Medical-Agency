import fs from 'fs';
import path from 'path';
import pool from '../config/database.js';

async function runSeed() {
  const sqlFilePath = path.join(process.cwd(), '../database/seed.sql');
  console.log('Reading seed SQL from:', sqlFilePath);
  
  const sql = fs.readFileSync(sqlFilePath, 'utf8');
  
  // Split queries by semicolon (but do not split on semicolons inside comments or strings)
  // Since our seed.sql uses simple statements separated by semicolon + newline, let's parse them:
  const queries = [];
  let currentQuery = '';
  
  const lines = sql.split('\n');
  for (const line of lines) {
    let cleanLine = line;
    const commentIdx = line.indexOf('--');
    if (commentIdx !== -1) {
      cleanLine = line.substring(0, commentIdx);
    }
    const trimmed = cleanLine.trim();
    if (!trimmed) {
      continue;
    }
    currentQuery += ' ' + cleanLine;
    if (trimmed.endsWith(';')) {
      queries.push(currentQuery.trim());
      currentQuery = '';
    }
  }

  console.log(`Found ${queries.length} queries to execute.`);
  
  const connection = await pool.getConnection();
  try {
    // Disable FK checks and run truncation & insertion
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    for (let i = 0; i < queries.length; i++) {
      console.log(`Executing query ${i + 1}/${queries.length}...`);
      await connection.query(queries[i]);
    }
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('Database seeding completed successfully!');
  } catch (error) {
    console.error('Seeding failed:', error);
  } finally {
    connection.release();
    pool.end();
  }
}

runSeed();
