async function verifyNewSuperAdmin() {
  try {
    console.log("1. Attempting login as new SUPER_ADMIN (admin2@rrmedicals.in / Admin@123)...");
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'admin2@rrmedicals.in', password: 'Admin@123' })
    });
    
    console.log("Login response status:", loginRes.status);
    const loginData = await loginRes.json();
    console.log("Login message:", loginData.message);
    
    if (!loginData.token) {
      throw new Error("Failed to retrieve authentication token for new SUPER_ADMIN.");
    }
    
    console.log("Returned User Payload:");
    console.log("  Role:", loginData.user.role);
    console.log("  Business ID (System ID):", loginData.user.business_id);
    console.log("  Staff ID:", loginData.user.staff_id);
    
    if (loginData.user.role !== 'SUPER_ADMIN') {
      throw new Error("Expected user role to be SUPER_ADMIN, but got: " + loginData.user.role);
    }
    
    console.log("\n2. Testing access to staff list (GET /api/staff)...");
    const staffRes = await fetch('http://localhost:5000/api/staff', {
      headers: {
        'Authorization': `Bearer ${loginData.token}`
      }
    });
    
    console.log("Staff list response status:", staffRes.status);
    if (staffRes.status !== 200) {
      throw new Error("Access denied to staff list for SUPER_ADMIN.");
    }
    
    const staffList = await staffRes.json();
    console.log(`Listed ${staffList.length} staff members successfully:`);
    staffList.forEach(s => {
      console.log(`  Staff ID: ${s.staff_id} | Name: ${s.staff_name} | Role: ${s.staff_role}`);
    });
    
    console.log("\nNew SUPER_ADMIN authentication and authorization verification passed successfully!");
  } catch (err) {
    console.error("Verification failed:", err.message);
  }
}

verifyNewSuperAdmin();
