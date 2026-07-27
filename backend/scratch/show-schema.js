import db from '../src/config/database.js';

async function showSchema() {
  try {
    const [colsUsers] = await db.query("SHOW COLUMNS FROM users");
    console.log("USERS COLUMNS:");
    console.log(colsUsers.map(c => `${c.Field}: ${c.Type}`));

    const [colsStaff] = await db.query("SHOW COLUMNS FROM staff");
    console.log("\nSTAFF COLUMNS:");
    console.log(colsStaff.map(c => `${c.Field}: ${c.Type}`));

    // Show existing staff rows
    const [staffRows] = await db.query("SELECT staff_id, staff_name, user_id, staff_role FROM staff ORDER BY staff_id ASC");
    console.log("\nEXISTING STAFF:");
    console.log(staffRows);

  } catch (err) {
    console.error(err);
  } finally {
    db.end();
  }
}

showSchema();
