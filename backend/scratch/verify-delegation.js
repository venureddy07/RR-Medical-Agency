import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import db from '../src/config/database.js';

const JWT_SECRET = 'rrmedicalagency_secret_jwt_key_2026_dsa';

async function verifyDelegation() {
  try {
    // Find SUPER_ADMIN
    const [superRow] = await db.query(`
      SELECT s.*, u.email, u.business_id, u.user_id 
      FROM staff s 
      JOIN users u ON s.user_id = u.user_id 
      WHERE s.staff_role = 'SUPER_ADMIN' LIMIT 1
    `);
    
    if (superRow.length === 0) {
      throw new Error('No SUPER_ADMIN found in database.');
    }
    const superUser = superRow[0];

    // Find ADMIN
    const [adminRow] = await db.query(`
      SELECT s.*, u.email, u.business_id, u.user_id 
      FROM staff s 
      JOIN users u ON s.user_id = u.user_id 
      WHERE s.staff_role = 'ADMIN' LIMIT 1
    `);
    
    if (adminRow.length === 0) {
      throw new Error('No ADMIN found in database to target.');
    }
    const targetAdmin = adminRow[0];
    console.log(`Found target ADMIN account: ${targetAdmin.staff_name} (ID: ${targetAdmin.staff_id})`);

    // Generate SUPER_ADMIN token directly
    const superToken = jwt.sign({
      user_id: superUser.user_id,
      business_id: superUser.business_id,
      email: superUser.email,
      role: 'SUPER_ADMIN',
      account_status: 'ACTIVE',
      staff_id: superUser.staff_id,
      staff_name: superUser.staff_name
    }, JWT_SECRET, { expiresIn: '1h' });

    const superHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${superToken}`
    };

    // Find an eligible employee (e.g. ORDER_MANAGER)
    const [staffList] = await db.query(`
      SELECT s.*, u.email, u.business_id, u.user_id 
      FROM staff s 
      JOIN users u ON s.user_id = u.user_id 
      WHERE s.staff_role = 'ORDER_MANAGER' LIMIT 1
    `);
    
    if (staffList.length === 0) {
      throw new Error('No ORDER_MANAGER staff found in database to test.');
    }
    const employee = staffList[0];
    const employeeId = employee.staff_id;
    const employeeUserId = employee.user_id;
    console.log(`Found eligible employee: ${employee.staff_name} (ID: ${employeeId}, User ID: ${employeeUserId})`);

    // Reset delegation status first
    await db.query("UPDATE staff SET admin_authority = 0, delegated_by_name = NULL, delegated_at = NULL WHERE staff_id = ?", [employeeId]);
    await db.query("DELETE FROM activity_logs WHERE module = 'Staff' AND action IN ('Granted Delegated Admin Authority', 'Revoked Delegated Admin Authority', 'Unauthorized Administrative Action Attempt')");

    console.log('\n2. Granting Delegated Admin Authority as SUPER_ADMIN...');
    const grantRes = await fetch(`http://localhost:5000/api/staff/${employeeId}/admin-authority`, {
      method: 'PUT',
      headers: superHeaders,
      body: JSON.stringify({ enable: true })
    });
    console.log('Grant response code:', grantRes.status);
    const grantData = await grantRes.json();
    console.log('Grant response message:', grantData.message);

    // Verify DB fields
    const [dbCheck] = await db.query("SELECT admin_authority, delegated_by_name, delegated_at FROM staff WHERE staff_id = ?", [employeeId]);
    console.log('DB Fields:');
    console.log('  admin_authority:', dbCheck[0].admin_authority);
    console.log('  delegated_by_name:', dbCheck[0].delegated_by_name);
    console.log('  delegated_at:', dbCheck[0].delegated_at);

    if (dbCheck[0].admin_authority !== 1 || !dbCheck[0].delegated_by_name) {
      throw new Error('Database updates for authority grant failed.');
    }

    console.log('\n3. Verifying employee notification for Grant...');
    const [notifCheck] = await db.query(
      "SELECT * FROM notifications WHERE user_id = ? AND title = 'Delegated Admin Authority Granted' ORDER BY created_at DESC LIMIT 1",
      [employeeUserId]
    );
    console.log('Found employee grant notification:', !!notifCheck[0]);
    if (!notifCheck[0] || !notifCheck[0].message.includes('administrative authority')) {
      throw new Error('Grant notification not found or invalid.');
    }

    console.log('\n4. Verifying activity log for Grant...');
    const [logCheck] = await db.query(
      "SELECT * FROM activity_logs WHERE module = 'Staff' AND action = 'Granted Delegated Admin Authority' AND reference_id = ?",
      [String(employeeId)]
    );
    console.log('Found activity log entry:', !!logCheck[0]);
    if (!logCheck[0]) {
      throw new Error('Activity log for Granted Delegated Admin Authority not found.');
    }

    console.log('\n5. Generating delegated employee token directly...');
    const empToken = jwt.sign({
      user_id: employee.user_id,
      business_id: employee.business_id,
      email: employee.email,
      role: 'ORDER_MANAGER',
      account_status: 'ACTIVE',
      staff_id: employee.staff_id,
      staff_name: employee.staff_name
    }, JWT_SECRET, { expiresIn: '1h' });

    const empHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${empToken}`
    };

    console.log('\n6. Testing delegated employee access to ADMIN-only endpoint (PUT /api/contacts/9999/status)...');
    const contactRes = await fetch('http://localhost:5000/api/contacts/9999/status', {
      method: 'PUT',
      headers: empHeaders,
      body: JSON.stringify({ status: 'READ' })
    });
    console.log('Employee access status (Expected: 404):', contactRes.status);
    if (contactRes.status !== 404) {
      throw new Error('Delegated admin was blocked from access to ADMIN-only route.');
    }

    console.log('\n7. Testing delegated employee restricted boundaries (Should fail with 403)...');
    
    // Attempt to toggle authority of someone else
    const restrictedRes1 = await fetch(`http://localhost:5000/api/staff/${employeeId}/admin-authority`, {
      method: 'PUT',
      headers: empHeaders,
      body: JSON.stringify({ enable: false })
    });
    console.log('Attempt to grant authority status (Expected: 403):', restrictedRes1.status);
    if (restrictedRes1.status !== 403) {
      throw new Error('Delegated admin bypassed SUPER_ADMIN-only settings boundary.');
    }

    // Attempt to edit SUPER_ADMIN
    const restrictedRes2 = await fetch(`http://localhost:5000/api/staff/${superUser.staff_id}`, {
      method: 'PUT',
      headers: empHeaders,
      body: JSON.stringify({ staffName: 'Hacked name' })
    });
    console.log('Attempt to edit SUPER_ADMIN status (Expected: 403):', restrictedRes2.status);
    if (restrictedRes2.status !== 403) {
      throw new Error('Delegated admin bypassed SUPER_ADMIN edit protection.');
    }

    console.log('\n8. Testing Prohibited Actions on ADMIN Account by Delegated Admin...');
    
    // Prohibited Edit ADMIN Profile
    const editAdminRes = await fetch(`http://localhost:5000/api/staff/${targetAdmin.staff_id}`, {
      method: 'PUT',
      headers: empHeaders,
      body: JSON.stringify({ staffName: 'Malicious Change', email: 'malicious@rrmedicals.in' })
    });
    console.log('Edit ADMIN profile status (Expected: 403):', editAdminRes.status);
    const editAdminData = await editAdminRes.json();
    console.log('Edit ADMIN error message:', editAdminData.message);
    if (editAdminRes.status !== 403 || !editAdminData.message.includes('permission to manage ADMIN or SUPER_ADMIN')) {
      throw new Error('Prohibited edit action on ADMIN was not properly blocked.');
    }

    // Prohibited Reset ADMIN Password
    const resetAdminRes = await fetch(`http://localhost:5000/api/staff/${targetAdmin.staff_id}/reset-password`, {
      method: 'POST',
      headers: empHeaders,
      body: JSON.stringify({ newPassword: 'HackedPassword123!' })
    });
    console.log('Reset ADMIN password status (Expected: 403):', resetAdminRes.status);
    const resetAdminData = await resetAdminRes.json();
    if (resetAdminRes.status !== 403 || !resetAdminData.message.includes('permission to manage ADMIN or SUPER_ADMIN')) {
      throw new Error('Prohibited password reset on ADMIN was not properly blocked.');
    }

    // Prohibited Deactivate ADMIN
    const deactivateAdminRes = await fetch(`http://localhost:5000/api/staff/${targetAdmin.staff_id}/deactivate`, {
      method: 'PUT',
      headers: empHeaders
    });
    console.log('Deactivate ADMIN status (Expected: 403):', deactivateAdminRes.status);
    const deactivateAdminData = await deactivateAdminRes.json();
    if (deactivateAdminRes.status !== 403 || !deactivateAdminData.message.includes('permission to manage ADMIN or SUPER_ADMIN')) {
      throw new Error('Prohibited deactivation on ADMIN was not properly blocked.');
    }

    // Prohibited Delete ADMIN
    const deleteAdminRes = await fetch(`http://localhost:5000/api/staff/${targetAdmin.staff_id}`, {
      method: 'DELETE',
      headers: empHeaders
    });
    console.log('Delete ADMIN status (Expected: 403):', deleteAdminRes.status);
    const deleteAdminData = await deleteAdminRes.json();
    if (deleteAdminRes.status !== 403 || !deleteAdminData.message.includes('permission to manage ADMIN or SUPER_ADMIN')) {
      throw new Error('Prohibited delete on ADMIN was not properly blocked.');
    }

    console.log('\n9. Verifying Unauthorized Administrative Action Attempt log...');
    const [unauthLogs] = await db.query(
      "SELECT * FROM activity_logs WHERE action = 'Unauthorized Administrative Action Attempt' ORDER BY created_at DESC"
    );
    console.log('Number of unauthorized attempts logged:', unauthLogs.length);
    if (unauthLogs.length === 0) {
      throw new Error('No Unauthorized Administrative Action Attempts were logged.');
    }
    console.log('Log details sample:');
    console.log('  Description:', unauthLogs[0].description);
    if (!unauthLogs[0].description.includes('Unauthorized action attempt by delegated admin')) {
      throw new Error('Unauthorized attempt description does not contain required metadata.');
    }

    console.log('\n10. Revoking Delegated Admin Authority as SUPER_ADMIN...');
    const revokeRes = await fetch(`http://localhost:5000/api/staff/${employeeId}/admin-authority`, {
      method: 'PUT',
      headers: superHeaders,
      body: JSON.stringify({ enable: false })
    });
    console.log('Revoke response code:', revokeRes.status);

    // Verify DB fields
    const [dbCheck2] = await db.query("SELECT admin_authority FROM staff WHERE staff_id = ?", [employeeId]);
    if (dbCheck2[0].admin_authority !== 0) {
      throw new Error('Database updates for authority revocation failed.');
    }

    console.log('\n11. Verifying revoked employee is now blocked from ADMIN-only endpoint...');
    const blockedRes = await fetch('http://localhost:5000/api/contacts/9999/status', {
      method: 'PUT',
      headers: empHeaders,
      body: JSON.stringify({ status: 'READ' })
    });
    console.log('Employee access status after revocation (Expected: 403):', blockedRes.status);
    if (blockedRes.status !== 403) {
      throw new Error('Revoked admin was allowed access to ADMIN-only route.');
    }

    console.log('\nDelegated Admin Authority and Hierarchy Restrictions Integration Tests passed successfully!');

  } catch (err) {
    console.error('Test failed:', err.message);
  } finally {
    db.end();
  }
}

verifyDelegation();
