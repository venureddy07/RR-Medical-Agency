import fs from 'fs';
import path from 'path';
import db from '../src/config/database.js';

async function verifyDiskUploads() {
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

    console.log('Clearing existing profile photo in DB to ensure fresh save...');
    await db.query('UPDATE staff SET profile_photo = NULL WHERE user_id = ?', [loginData.user.user_id]);

    console.log('\n2. Testing PUT /api/auth/profile with Base64 image to write to disk...');
    // Single pixel base64 PNG
    const mockBase64Photo = 'data:image/png;base64,iVBORw0KGgoAAAANS55555hFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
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
    const savedPath = profileData.user?.details?.profile_photo;
    console.log('Saved photo path in response:', savedPath);

    if (!savedPath || !savedPath.startsWith('/uploads/profile-images/')) {
      throw new Error('Image path was not properly mapped to uploads relative path.');
    }

    // Check if file exists on disk
    const diskPath = path.join(process.cwd(), savedPath);
    console.log('Verifying file exists on disk at:', diskPath);
    const fileExistsOnDisk = fs.existsSync(diskPath);
    console.log('File exists on disk:', fileExistsOnDisk);

    if (!fileExistsOnDisk) {
      throw new Error('Image was not written to disk.');
    }

    // Fetch the file through Express static middleware
    console.log('\n3. Fetching the uploaded file via HTTP static routing...');
    const fileFetchRes = await fetch(`http://localhost:5000${savedPath}`);
    console.log('Static route response code:', fileFetchRes.status);

    if (fileFetchRes.status !== 200) {
      throw new Error('Static routing failed to serve uploaded file.');
    }

    // Delete photo
    console.log('\n4. Testing photo removal queue...');
    const removeRes = await fetch('http://localhost:5000/api/auth/profile', {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        fullName: 'Super Admin Elite',
        phone: '9988776655',
        address: '123 Elite Street, Sector 62',
        profilePhoto: '' // empty string removes photo
      })
    });

    console.log('Remove update response code:', removeRes.status);
    const removeData = await removeRes.json();
    console.log('Photo path after removal (should be null/empty):', removeData.user?.details?.profile_photo);

    // Verify old file is cleaned up from disk
    const oldFileStillExists = fs.existsSync(diskPath);
    console.log('Old file still exists on disk after removal:', oldFileStillExists);

    if (oldFileStillExists) {
      throw new Error('Old image file was not deleted from disk after photo removal.');
    }

    console.log('\nAll profile photo disk storage integration tests passed successfully!');

  } catch (err) {
    console.error('Test failed:', err.message);
  } finally {
    db.end();
  }
}

verifyDiskUploads();
