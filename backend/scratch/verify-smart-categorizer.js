import fs from 'fs';
import path from 'path';
import db from '../src/config/database.js';

async function verifySmartCategorizer() {
  try {
    // Clean old records first to prevent contamination
    await db.query('DELETE FROM contact_messages');
    await db.query("DELETE FROM activity_logs WHERE module = 'Customer'");

    console.log('1. Submitting test contact requests...');
    
    // Request 1: Business Registration
    const res1 = await fetch('http://localhost:5000/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Register Person',
        businessName: 'Business store A',
        phone: '1234567890',
        email: 'info@storea.com',
        message: 'I want to create a wholesale account and join the platform.'
      })
    });
    const d1 = await res1.json();
    const id1 = d1.messageId;

    // Request 2: Order Support (Urgent)
    const res2 = await fetch('http://localhost:5000/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Order Person',
        businessName: 'Business store B',
        phone: '2345678901',
        email: 'info@storeb.com',
        message: 'URGENT! I placed an order yesterday and it has not been processed.'
      })
    });
    const d2 = await res2.json();
    const id2 = d2.messageId;

    // Request 3: Delivery Support
    const res3 = await fetch('http://localhost:5000/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Delivery Person',
        businessName: 'Business store C',
        phone: '3456789012',
        email: 'info@storec.com',
        message: 'Tracking status says transit, but shipment has not arrived.'
      })
    });
    const d3 = await res3.json();
    const id3 = d3.messageId;

    console.log('\n2. Logging in as Admin (admin1@rrmedicals.in)...');
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrBusinessId: 'admin1@rrmedicals.in', password: 'Admin@123' })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;
    
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    console.log('\n3. Verifying message categorization, priorities, and assigned departments...');
    const listRes = await fetch('http://localhost:5000/api/contacts', { headers });
    const messages = await listRes.json();
    console.log('Total contact messages returned:', messages.length);

    const m1 = messages.find(m => m.message_id === id1);
    const m2 = messages.find(m => m.message_id === id2);
    const m3 = messages.find(m => m.message_id === id3);

    console.log('Message 1:');
    console.log('  Category (Expected: Business Registration):', m1?.category);
    console.log('  Priority (Expected: NORMAL):', m1?.priority);
    console.log('  Department (Expected: Admin Department):', m1?.assigned_department);
    if (m1?.category !== 'Business Registration' || m1?.priority !== 'NORMAL') {
      throw new Error('Message 1 classification failed.');
    }

    console.log('Message 2:');
    console.log('  Category (Expected: Order Support):', m2?.category);
    console.log('  Priority (Expected: HIGH):', m2?.priority);
    console.log('  Department (Expected: Order Department):', m2?.assigned_department);
    if (m2?.category !== 'Order Support' || m2?.priority !== 'HIGH') {
      throw new Error('Message 2 classification failed.');
    }

    console.log('Message 3:');
    console.log('  Category (Expected: Delivery Support):', m3?.category);
    console.log('  Priority (Expected: NORMAL):', m3?.priority);
    console.log('  Department (Expected: Delivery Department):', m3?.assigned_department);
    if (m3?.category !== 'Delivery Support') {
      throw new Error('Message 3 classification failed.');
    }

    console.log('\n4. Verifying "Log Only" constraint (Checking that Message Received is NOT logged)...');
    const [receivedLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Message Received'`
    );
    console.log('Message Received logs count (should be 0):', receivedLogs.length);
    if (receivedLogs.length > 0) {
      throw new Error('Received messages must not trigger audit logs under log only constraint.');
    }

    console.log('\n5. Simulating details view (Should log "Viewed")...');
    await fetch(`http://localhost:5000/api/contacts/${id1}`, { headers });
    const [viewedLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Viewed' AND reference_id = ?`,
      [String(id1)]
    );
    console.log('Viewed logs count:', viewedLogs.length);
    if (viewedLogs.length === 0) {
      throw new Error('Viewed audit log not written.');
    }

    console.log('\n6. Updating category (Should log "Changed Category")...');
    const catRes = await fetch(`http://localhost:5000/api/contacts/${id1}/category`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ category: 'Technical Support' })
    });
    console.log('Update category response:', catRes.status);
    const [catLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Changed Category' AND reference_id = ?`,
      [String(id1)]
    );
    console.log('Changed Category logs count:', catLogs.length);
    if (catLogs.length === 0) {
      throw new Error('Changed Category audit log not written.');
    }

    console.log('\n7. Updating priority (Should log "Changed Priority")...');
    const priRes = await fetch(`http://localhost:5000/api/contacts/${id1}/priority`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ priority: 'HIGH' })
    });
    console.log('Update priority response:', priRes.status);
    const [priLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Changed Priority' AND reference_id = ?`,
      [String(id1)]
    );
    console.log('Changed Priority logs count:', priLogs.length);
    if (priLogs.length === 0) {
      throw new Error('Changed Priority audit log not written.');
    }

    console.log('\nSmart Contact Messages and Categorizer Integration Tests passed successfully!');

  } catch (err) {
    console.error('Test failed:', err.message);
  } finally {
    db.end();
  }
}

verifySmartCategorizer();
