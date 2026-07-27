import db from '../src/config/database.js';

async function testStaffEnhancement() {
  try {
    console.log('1. Logging in as admin...');
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'admin1@rrmedicals.in', password: 'Admin@123' })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    if (!token) {
      throw new Error('Failed to retrieve token during login.');
    }

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    console.log('\n2. Querying existing staff list...');
    const listRes = await fetch('http://localhost:5000/api/staff', { headers });
    const staffList = await listRes.json();
    console.log(`Current staff size: ${staffList.length}`);

    // Find a staff member to update (e.g. OM1001 / ID 3)
    const staffToUpdate = staffList.find(s => s.business_id === 'OM1001');
    if (!staffToUpdate) {
      throw new Error('OM1001 staff member not found in directory.');
    }

    console.log(`\n3. Simulating an edit for staff ID ${staffToUpdate.staff_id}...`);
    console.log(`Original Name: ${staffToUpdate.staff_name}, Phone: ${staffToUpdate.phone}, Secondary Role: ${staffToUpdate.secondary_role}`);

    const editRes = await fetch(`http://localhost:5000/api/staff/${staffToUpdate.staff_id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        staffName: 'Rahul OM Manager',
        email: staffToUpdate.email,
        phone: '+91 98888-77777',
        address: 'New HQ Office Delhi',
        department: 'Operations',
        profilePhoto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d',
        role: 'ORDER_MANAGER',
        secondaryRole: 'DELIVERY_MANAGER',
        status: 'ACTIVE',
        staffId: 'OM1001'
      })
    });

    console.log('Update Response Status:', editRes.status);
    const editResult = await editRes.json();
    console.log('Update Response Payload:', editResult);

    console.log('\n4. Fetching activity logs to verify audit trail changes...');
    const logsRes = await fetch('http://localhost:5000/api/activity-logs?module=Staff', { headers });
    const logs = await logsRes.json();
    console.log(`Retrieved ${logs.length} staff logs.`);
    
    // Print the audit log details
    logs.slice(0, 5).forEach(l => {
      console.log(`- Action: ${l.action}, Ref: ${l.reference_id}, Description: ${l.description}`);
    });

    console.log('\n5. Verifying role union routing permissions...');
    // Log in as OM1001 (which has secondary role DELIVERY_MANAGER)
    console.log('Logging in as OM1001...');
    const staffLoginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'OM1001', password: 'password123' })
    });
    const staffLoginData = await staffLoginRes.json();
    const staffToken = staffLoginData.token;

    // A DELIVERY_MANAGER role route: GET /api/deliveries
    console.log('Accessing deliveries list with OM1001 token (expecting union role access)...');
    const delRes = await fetch('http://localhost:5000/api/deliveries', {
      headers: { 'Authorization': `Bearer ${staffToken}` }
    });
    console.log('Deliveries access response status:', delRes.status);

  } catch (error) {
    console.error('Test execution failed:', error.message);
  } finally {
    db.end();
  }
}

testStaffEnhancement();
