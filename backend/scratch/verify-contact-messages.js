import fs from 'fs';
import path from 'path';
import db from '../src/config/database.js';

async function verifyContactMessages() {
  try {
    console.log('1. Simulating guest Contact Form submission...');
    const submitRes = await fetch('http://localhost:5000/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Balaji Rao',
        businessName: 'Sri Balaji Medicals',
        phone: '9845012345',
        email: 'balaji@balajimedicals.com',
        message: 'Requesting wholesale pricing lists for critical care medicines.'
      })
    });

    console.log('Submission status code:', submitRes.status);
    const submitData = await submitRes.json();
    console.log('Submission message:', submitData.message);
    const messageId = submitData.messageId;
    console.log('Generated Message ID:', messageId);

    if (submitRes.status !== 201 || !messageId) {
      throw new Error('Contact form submission failed.');
    }

    console.log('\n2. Logging in as Admin (admin1@rrmedicals.in)...');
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

    console.log('\n3. Verifying admin notifications contain the new alert...');
    const notifRes = await fetch('http://localhost:5000/api/notifications', { headers });
    const notifs = await notifRes.json();
    const contactNotif = notifs.find(n => n.title === 'New Contact Message');
    console.log('Found "New Contact Message" notification:', !!contactNotif);
    if (contactNotif) {
      console.log('Notification Content:\n', contactNotif.message);
      if (!contactNotif.message.includes('Sri Balaji Medicals')) {
        throw new Error('Notification message does not contain the business name.');
      }
    } else {
      throw new Error('Could not find expected notification.');
    }

    console.log('\n4. Verifying audit logs for "Message Received"...');
    const [receivedLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Message Received' AND reference_id = ?`,
      [String(messageId)]
    );
    console.log('Message Received logs count:', receivedLogs.length);
    if (receivedLogs.length === 0) {
      throw new Error('No Message Received audit log found.');
    }

    console.log('\n5. Fetching message list inside Admin Dashboard...');
    const listRes = await fetch('http://localhost:5000/api/contacts', { headers });
    const messages = await listRes.json();
    console.log('Total contact messages returned:', messages.length);
    const foundMsg = messages.find(m => m.message_id === messageId);
    if (!foundMsg) {
      throw new Error('Submitted contact message not found in the messages list.');
    }
    console.log('Message Status (should be NEW):', foundMsg.status);

    console.log('\n6. Fetching message details (and triggering Viewed log)...');
    const detailRes = await fetch(`http://localhost:5000/api/contacts/${messageId}`, { headers });
    console.log('Details status code:', detailRes.status);
    const detailData = await detailRes.json();
    console.log('Message details body:', detailData.message);

    const [viewedLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Message Viewed' AND reference_id = ?`,
      [String(messageId)]
    );
    console.log('Message Viewed logs count:', viewedLogs.length);
    if (viewedLogs.length === 0) {
      throw new Error('No Message Viewed audit log found.');
    }

    console.log('\n7. Updating message status to READ...');
    const readRes = await fetch(`http://localhost:5000/api/contacts/${messageId}/status`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ status: 'READ' })
    });
    console.log('Read update response code:', readRes.status);
    const [readLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Message Marked Read' AND reference_id = ?`,
      [String(messageId)]
    );
    console.log('Message Marked Read logs count:', readLogs.length);
    if (readLogs.length === 0) {
      throw new Error('No Message Marked Read audit log found.');
    }

    console.log('\n8. Deleting message...');
    const deleteRes = await fetch(`http://localhost:5000/api/contacts/${messageId}`, {
      method: 'DELETE',
      headers
    });
    console.log('Delete response code:', deleteRes.status);

    const [deletedLogs] = await db.query(
      `SELECT * FROM activity_logs WHERE module = 'Customer' AND action = 'Message Deleted' AND reference_id = ?`,
      [String(messageId)]
    );
    console.log('Message Deleted logs count:', deletedLogs.length);
    if (deletedLogs.length === 0) {
      throw new Error('No Message Deleted audit log found.');
    }

    console.log('\nAll contact messages management integration tests passed successfully!');

  } catch (err) {
    console.error('Test failed:', err.message);
  } finally {
    db.end();
  }
}

verifyContactMessages();
