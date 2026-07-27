import db from '../src/config/database.js';

async function showCreateDeliveries() {
  try {
    const [rows] = await db.query("SHOW CREATE TABLE deliveries");
    console.log(rows[0]['Create Table']);
  } catch (err) {
    console.error(err);
  } finally {
    db.end();
  }
}

showCreateDeliveries();
