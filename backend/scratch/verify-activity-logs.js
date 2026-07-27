import db from '../src/config/database.js';

async function testLogging() {
  try {
    console.log('1. Fetching recent activity logs from database...');
    const [initialLogs] = await db.query('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 5');
    console.log('Current total logs:', initialLogs.length);

    console.log('2. Simulating a login request for admin1@rrmedicals.in...');
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'admin1@rrmedicals.in', password: 'Admin@123' })
    });
    console.log('Login Response Status:', loginRes.status);
    const loginData = await loginRes.json();
    const token = loginData.token;

    if (!token) {
      throw new Error('Failed to retrieve token during login simulation.');
    }

    console.log('3. Requesting activity logs API endpoint with admin token...');
    const logsRes = await fetch('http://localhost:5000/api/activity-logs', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    console.log('Logs API Status:', logsRes.status);
    const logsData = await logsRes.json();
    console.log('Logs retrieved from API count:', logsData.length);
    if (logsData.length > 0) {
      console.log('Latest Log Entry Details:', {
        log_id: logsData[0].log_id,
        user_name: logsData[0].user_name,
        role: logsData[0].role,
        module: logsData[0].module,
        action: logsData[0].action,
        description: logsData[0].description,
        created_at: logsData[0].created_at
      });
    }

  } catch (error) {
    console.error('Audit Log verification failed:', error);
  } finally {
    db.end();
  }
}

testLogging();
