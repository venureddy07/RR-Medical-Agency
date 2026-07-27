import db from '../src/config/database.js';

async function verifyReportsInvoice() {
  try {
    console.log('1. Logging in as Admin (admin1@rrmedicals.in)...');
    const adminLoginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'admin1@rrmedicals.in', password: 'Admin@123' })
    });
    const adminToken = (await adminLoginRes.json()).token;

    if (!adminToken) {
      throw new Error('Failed to retrieve Admin token.');
    }

    const adminHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    };

    console.log('\n2. Testing sales report query with filters (Status = DELIVERED, search = Apex)...');
    const salesReportRes = await fetch('http://localhost:5000/api/reports/sales?status=DELIVERED&search=Apex', {
      headers: adminHeaders
    });
    
    console.log('Sales Report API Status:', salesReportRes.status);
    const reportData = await salesReportRes.json();
    console.log(`Summary of matches found:`, reportData.summary);
    console.log(`Orders found count:`, reportData.orders.length);
    if (reportData.orders.length > 0) {
      console.log(`First Order found: ID #${reportData.orders[0].order_id}, Client: ${reportData.orders[0].business_name}, Total: ₹${reportData.orders[0].total_amount}`);
    }

    console.log('\n3. Testing sales report query by invoice search keyword (e.g. search = INV-ORD-2)...');
    const invReportRes = await fetch('http://localhost:5000/api/reports/sales?search=INV-ORD-2', {
      headers: adminHeaders
    });
    const invData = await invReportRes.json();
    console.log(`Invoice search matched order count:`, invData.orders.length);
    if (invData.orders.length > 0) {
      console.log(`Matched Order Detail: ID #${invData.orders[0].order_id}, Client: ${invData.orders[0].business_name}`);
    }

    console.log('\n4. Verifying customer invoice security (Customer Ownership Guard)...');
    
    // Let's get customer email/password and log in as Customer 1
    // Customer 1: business_id = RRC-7815 (Apex Pharma / owner: Dr. Ankit Patel)
    // Let's log in as user for Customer 1
    const custLoginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'RRC-7815', password: 'password123' }) // assuming default test password
    });
    
    const custLoginData = await custLoginRes.json();
    const custToken = custLoginData.token;
    
    if (!custToken) {
      console.log('Failed to log in with customer credentials. Skipping customer role verification.');
      return;
    }

    const custHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${custToken}`
    };

    // Customer 1 has order_id 2 (associated with customer_id 1 / Apex Pharma)
    console.log('Accessing own Order #2 (expecting 200 OK)...');
    const ownOrderRes = await fetch('http://localhost:5000/api/orders/2', { headers: custHeaders });
    console.log('Status:', ownOrderRes.status);
    
    // Customer 1 does NOT own Order #1 (associated with customer_id 2 / Wellness Pharmacy)
    console.log('Accessing another customer\'s Order #1 (expecting 403 Forbidden)...');
    const diffOrderRes = await fetch('http://localhost:5000/api/orders/1', { headers: custHeaders });
    console.log('Status:', diffOrderRes.status);
    const diffData = await diffOrderRes.json();
    console.log('Response Payload:', diffData);

  } catch (error) {
    console.error('Integration test failed:', error);
  } finally {
    db.end();
  }
}

verifyReportsInvoice();
