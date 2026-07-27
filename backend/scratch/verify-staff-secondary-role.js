import db from '../src/config/database.js';

async function verifyStaffSecondaryRole() {
  try {
    // 1. Login as SUPER_ADMIN
    console.log("1. Logging in as SUPER_ADMIN...");
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'admin1@rrmedicals.in', password: 'Admin@123' })
    });
    
    if (loginRes.status !== 200) {
      throw new Error("Failed to log in as SUPER_ADMIN");
    }
    const { token } = await loginRes.json();
    console.log("Login successful. Token acquired.");

    // 2. Locate an ADMIN staff member
    const [adminStaff] = await db.query(
      "SELECT staff_id, staff_name FROM staff WHERE staff_role = 'ADMIN' LIMIT 1"
    );

    if (adminStaff.length === 0) {
      throw new Error("No ADMIN staff member found in database to test.");
    }
    const admin = adminStaff[0];
    console.log(`Found target ADMIN staff member: ${admin.staff_name} (ID: ${admin.staff_id})`);

    // 3. Attempt to update ADMIN profile with secondaryRole = "None"
    console.log("\n2. Attempting to update ADMIN profile via PUT /api/staff/:id with secondaryRole = 'None'...");
    const updateRes = await fetch(`http://localhost:5000/api/staff/${admin.staff_id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        staffName: admin.staff_name,
        email: 'venureddy.pagidela@gmail.com',
        phone: '9999999999',
        role: 'ADMIN',
        secondaryRole: 'None', // Should be normalized to NULL by backend
        status: 'ACTIVE',
        staffId: 'RRA-1234'
      })
    });

    console.log("Update response status:", updateRes.status);
    const updateData = await updateRes.json();
    console.log("Update message:", updateData.message);

    if (updateRes.status !== 200) {
      throw new Error(`Profile edit failed with status: ${updateRes.status}. Message: ${updateData.message}`);
    }

    // 4. Query database to confirm secondary_role is strictly NULL
    console.log("\n3. Querying database to verify secondary_role value for ADMIN...");
    const [dbCheck] = await db.query(
      "SELECT staff_name, staff_role, secondary_role FROM staff WHERE staff_id = ?",
      [admin.staff_id]
    );

    console.log("Database values:");
    console.log("  Name:", dbCheck[0].staff_name);
    console.log("  Primary Role:", dbCheck[0].staff_role);
    console.log("  Secondary Role:", dbCheck[0].secondary_role);

    if (dbCheck[0].secondary_role !== null) {
      throw new Error(`Expected secondary_role to be NULL, but got: '${dbCheck[0].secondary_role}'`);
    }

    console.log("\nSecondary role NULL sanitization verification passed successfully!");

  } catch (err) {
    console.error("Test failed:", err.message);
  } finally {
    db.end();
  }
}

verifyStaffSecondaryRole();
