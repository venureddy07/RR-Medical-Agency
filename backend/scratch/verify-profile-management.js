import db from '../src/config/database.js';

async function testProfileAndReset() {
  try {
    console.log('1. Logging in as Admin (admin1@rrmedicals.in)...');
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'admin1@rrmedicals.in', password: 'Admin@123' })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    if (!token) {
      throw new Error('Failed to retrieve login token.');
    }

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    console.log('\n2. Testing PUT /api/auth/profile to update Name, Phone, and Photo...');
    const mockBase64Photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const profileRes = await fetch('http://localhost:5000/api/auth/profile', {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        fullName: 'Super Admin Elite',
        phone: '9988776655',
        address: '123 Elite Street, Sector 62',
        profilePhoto: mockBase64Photo
      })
    });

    console.log('Profile update response code:', profileRes.status);
    const profileData = await profileRes.json();
    console.log('Updated Profile Response (subset):', {
      staff_name: profileData.user?.staff_name,
      email: profileData.user?.email,
      phone: profileData.user?.details?.phone,
      address: profileData.user?.details?.address,
      has_photo: !!profileData.user?.details?.profile_photo
    });

    console.log('\n3. Verifying profile updates in DB and checking Audit Logs...');
    const [logs] = await db.query(
      'SELECT action, module, description FROM activity_logs ORDER BY log_id DESC LIMIT 2'
    );
    console.log('Recent Audit Logs:', logs);

    console.log('\n4. Testing password change complexity validations...');
    // Test Case 4.1: Weak Password (no number / special character)
    console.log('Test 4.1: Weak password without numbers/special chars (expecting 400)...');
    const passResWeak = await fetch('http://localhost:5000/api/auth/change-password', {
      method: 'POST',
      headers,
      body: JSON.stringify({ oldPassword: 'Admin@123', newPassword: 'WeakPassword' })
    });
    console.log('Weak Password status:', passResWeak.status);
    console.log('Weak Password message:', await passResWeak.json());

    // Test Case 4.2: Valid Password
    console.log('\nTest 4.2: Valid password containing all checks (expecting 200)...');
    const passResValid = await fetch('http://localhost:5000/api/auth/change-password', {
      method: 'POST',
      headers,
      body: JSON.stringify({ oldPassword: 'Admin@123', newPassword: 'NewAdminPassword@2026' })
    });
    console.log('Valid Password status:', passResValid.status);
    console.log('Valid Password message:', await passResValid.json());

    // Test Case 4.3: Verify audit log for Password Changed
    console.log('\n5. Verifying Password Changed Audit Log...');
    const [passLogs] = await db.query(
      'SELECT action, module, description FROM activity_logs ORDER BY log_id DESC LIMIT 1'
    );
    console.log('Latest Audit Log:', passLogs[0]);

    // Restore password to Admin@123 for other tests/normal flow
    console.log('\n6. Restoring original password to Admin@123...');
    const restoreRes = await fetch('http://localhost:5000/api/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ oldPassword: 'NewAdminPassword@2026', newPassword: 'Admin@123' })
    });
    console.log('Restore status:', restoreRes.status);

  } catch (err) {
    console.error('Test crashed:', err);
  } finally {
    db.end();
  }
}

testProfileAndReset();
