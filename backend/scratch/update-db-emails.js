import db from '../src/config/database.js';

async function updateDbEmails() {
  try {
    // 1. Update any admin2@rrmedicals.in to admin2@rrmedicals.in
    await db.query(
      "UPDATE users SET email = 'admin2@rrmedicals.in' WHERE email = 'admin2@rrmedicals.in'"
    );

    // 2. Select all staff users
    const staffRoles = ['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'DELIVERY_MANAGER'];
    const [users] = await db.query(
      "SELECT user_id, email, role FROM users WHERE role IN (?, ?, ?, ?, ?)",
      staffRoles
    );

    console.log("Found staff users:");
    console.log(users);

    let updatedCount = 0;
    for (const u of users) {
      let newEmail = u.email;
      if (u.email.endsWith('@rrmedicals.in')) {
        const username = u.email.split('@')[0];
        if (username === 'admin') {
          newEmail = 'admin1@rrmedicals.in';
        } else {
          newEmail = `${username}@rrmedicals.in`;
        }
      } else if (u.email === 'admin1@rrmedicals.in' || u.email === 'admin1@rrmedicals.in') {
        newEmail = 'admin1@rrmedicals.in';
      }

      if (newEmail !== u.email) {
        console.log(`Updating user_id ${u.user_id}: ${u.email} -> ${newEmail}`);
        await db.query(
          "UPDATE users SET email = ? WHERE user_id = ?",
          [newEmail, u.user_id]
        );
        updatedCount++;
      }
    }

    console.log(`Database update complete. ${updatedCount} staff email records updated.`);
  } catch (err) {
    console.error("Database migration error:", err);
  } finally {
    db.end();
  }
}

updateDbEmails();
