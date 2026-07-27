const BASE_URL = 'http://localhost:5000/api';

async function runVerification() {
  console.log('--- START STAFF MANAGEMENT VERIFICATION ---');

  let adminToken = '';
  
  // Step 1: Login as Admin
  try {
    console.log('Logging in as Admin (admin1@rrmedicals.in / Admin@123)...');
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emailOrBusinessId: 'admin1@rrmedicals.in',
        password: 'Admin@123'
      })
    });
    
    const data = await loginRes.json();
    if (!loginRes.ok) throw new Error(data.message || 'Login failed');
    
    adminToken = data.token;
    console.log('Admin login successful!');
  } catch (e) {
    console.error('Admin login failed:', e.message);
    process.exit(1);
  }

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${adminToken}`
  };

  // Step 2: Attempt creating staff with invalid formats
  const invalidCases = [
    {
      role: 'ORDER_MANAGER',
      staffId: 'OM100', // Too short
      label: 'Too short numeric part'
    },
    {
      role: 'ORDER_MANAGER',
      staffId: 'OM10001', // Too long
      label: 'Too long numeric part'
    },
    {
      role: 'ORDER_MANAGER',
      staffId: 'IM1001', // Wrong prefix for role
      label: 'Wrong prefix'
    },
    {
      role: 'INVENTORY_MANAGER',
      staffId: 'DM1001', // Wrong prefix for role
      label: 'Wrong prefix'
    },
    {
      role: 'DELIVERY_MANAGER',
      staffId: 'OM1001', // Wrong prefix for role
      label: 'Wrong prefix'
    }
  ];

  for (const tc of invalidCases) {
    try {
      console.log(`Testing invalid registration: Role=${tc.role}, StaffID=${tc.staffId} (${tc.label})...`);
      const regRes = await fetch(`${BASE_URL}/staff`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          staffName: 'Test Validation User',
          email: `test_val_${Math.floor(Math.random() * 100000)}@val.com`,
          phone: '1234567890',
          role: tc.role,
          password: 'password123',
          staffId: tc.staffId
        })
      });
      const data = await regRes.json();
      if (regRes.ok) {
        console.error(`FAIL: Expected registration to be rejected, but it succeeded!`);
        process.exit(1);
      }
      console.log(`SUCCESS: Rejected as expected. Status: ${regRes.status}, Message: ${data.message}`);
    } catch (e) {
      console.error('FAIL: Request failed:', e.message);
      process.exit(1);
    }
  }

  // Step 3: Register a valid Order Manager
  const validStaffId = 'OM1024';
  const staffEmail = 'test_om_manager@rrmedicals.in';
  try {
    console.log(`Registering a valid Order Manager: ${validStaffId}...`);
    const regRes = await fetch(`${BASE_URL}/staff`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        staffName: 'Automated Test Order Manager',
        email: staffEmail,
        phone: '9999912345',
        role: 'ORDER_MANAGER',
        password: 'password123',
        staffId: validStaffId
      })
    });
    const data = await regRes.json();
    if (!regRes.ok) throw new Error(data.message);
    console.log('Registration Response:', data.message);
  } catch (e) {
    console.error('FAIL: Registration failed:', e.message);
    process.exit(1);
  }

  // Step 4: Attempt registering a duplicate Staff ID
  try {
    console.log(`Testing duplicate Staff ID registration: ${validStaffId}...`);
    const regRes = await fetch(`${BASE_URL}/staff`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        staffName: 'Duplicate ID User',
        email: 'dup_email@rrmedicals.in',
        phone: '1234567890',
        role: 'ORDER_MANAGER',
        password: 'password123',
        staffId: validStaffId
      })
    });
    const data = await regRes.json();
    if (regRes.ok) {
      console.error(`FAIL: Expected duplicate registration to be rejected, but it succeeded!`);
      process.exit(1);
    }
    console.log(`SUCCESS: Rejected duplicate as expected. Status: ${regRes.status}, Message: ${data.message}`);
  } catch (e) {
    console.error('FAIL: Duplicate check failed:', e.message);
    process.exit(1);
  }

  // Step 5: Test login restrictions
  // 5a. Staff member trying to login with Email (should FAIL)
  try {
    console.log(`Testing staff login with EMAIL (should be rejected)...`);
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emailOrBusinessId: staffEmail,
        password: 'password123'
      })
    });
    const data = await loginRes.json();
    if (loginRes.ok) {
      console.error('FAIL: Staff user successfully logged in using email!');
      process.exit(1);
    }
    console.log(`SUCCESS: Login rejected as expected. Status: ${loginRes.status}, Message: ${data.message}`);
  } catch (e) {
    console.error('FAIL: Email login block check failed:', e.message);
    process.exit(1);
  }

  // 5b. Staff member trying to login with Staff ID (should SUCCEED)
  try {
    console.log(`Testing staff login with Staff ID ${validStaffId} (should succeed)...`);
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emailOrBusinessId: validStaffId,
        password: 'password123'
      })
    });
    const data = await loginRes.json();
    if (!loginRes.ok) throw new Error(data.message);
    console.log(`SUCCESS: Logged in. Role returned: ${data.user?.role}`);
  } catch (e) {
    console.error('FAIL: Staff login failed:', e.message);
    process.exit(1);
  }

  // 5c. Admin trying to login with Business ID (should FAIL)
  try {
    console.log(`Testing Admin login with Business ID "ADMIN001" (should be rejected)...`);
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emailOrBusinessId: 'ADMIN001',
        password: 'Admin@123'
      })
    });
    const data = await loginRes.json();
    if (loginRes.ok) {
      console.error('FAIL: Admin successfully logged in using Business ID!');
      process.exit(1);
    }
    console.log(`SUCCESS: Login rejected as expected. Status: ${loginRes.status}, Message: ${data.message}`);
  } catch (e) {
    console.error('FAIL: Admin login block check failed:', e.message);
    process.exit(1);
  }

  // Step 6: Verify Staff search in list
  try {
    console.log('Fetching staff list to verify business_id is populated...');
    const listRes = await fetch(`${BASE_URL}/staff`, {
      headers: authHeaders
    });
    const data = await listRes.json();
    const createdOM = data.find(s => s.email === staffEmail);
    if (!createdOM || createdOM.business_id !== validStaffId) {
      console.error('FAIL: Created OM not found or business_id is incorrect in list response:', createdOM);
      process.exit(1);
    }
    console.log(`SUCCESS: Found user in list with correct Staff ID: ${createdOM.business_id}`);
  } catch (e) {
    console.error('FAIL: Failed to fetch staff list:', e.message);
    process.exit(1);
  }

  console.log('--- ALL VERIFICATION CHECKS PASSED SUCCESSFULLY! ---');
  process.exit(0);
}

runVerification();
