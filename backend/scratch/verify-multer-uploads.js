import fs from 'fs';
import path from 'path';
import db from '../src/config/database.js';

async function verifyMulterUploads() {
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

    console.log('\n2. Building multipart/form-data payload with a dummy image file...');
    
    // Clear existing photo first to ensure clean state
    await db.query('UPDATE staff SET profile_photo = NULL WHERE user_id = ?', [loginData.user.user_id]);

    // Create a dummy image file on disk to upload
    const dummyFilePath = path.join(process.cwd(), 'scratch/dummy.png');
    if (!fs.existsSync(path.dirname(dummyFilePath))) {
      fs.mkdirSync(path.dirname(dummyFilePath), { recursive: true });
    }
    fs.writeFileSync(dummyFilePath, Buffer.from('dummy image content'));

    // Construct FormData request
    const formData = new FormData();
    formData.append('fullName', 'Super Multer Admin');
    formData.append('phone', '8888777766');
    
    const fileBlob = new Blob([fs.readFileSync(dummyFilePath)], { type: 'image/png' });
    formData.append('profilePhoto', fileBlob, 'avatar.png');

    console.log('3. Sending PUT /api/auth/profile with multipart/form-data upload...');
    const uploadRes = await fetch('http://localhost:5000/api/auth/profile', {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    console.log('Response status code:', uploadRes.status);
    const uploadData = await uploadRes.json();
    const savedPath = uploadData.user?.details?.profile_photo;
    console.log('Saved image relative path returned:', savedPath);

    if (!savedPath || !savedPath.startsWith('/uploads/profile-images/')) {
      throw new Error('Path was not properly saved inside uploads directory.');
    }

    // Verify file exists on disk
    const diskPath = path.join(process.cwd(), savedPath);
    console.log('Verifying uploaded file exists on server disk at:', diskPath);
    const exists = fs.existsSync(diskPath);
    console.log('Exists on disk:', exists);
    if (!exists) {
      throw new Error('File does not exist on disk.');
    }

    // Clean up dummy temp file
    if (fs.existsSync(dummyFilePath)) {
      fs.unlinkSync(dummyFilePath);
    }

    // 4. Test upload size limit
    console.log('\n4. Testing file size limit validation (uploading 6MB dummy file)...');
    const largeFilePath = path.join(process.cwd(), 'scratch/large_dummy.png');
    // Write 6MB of dummy bytes
    fs.writeFileSync(largeFilePath, Buffer.alloc(6 * 1024 * 1024));

    const largeFormData = new FormData();
    largeFormData.append('fullName', 'Large Admin');
    
    const largeBlob = new Blob([fs.readFileSync(largeFilePath)], { type: 'image/png' });
    largeFormData.append('profilePhoto', largeBlob, 'large_avatar.png');

    const largeRes = await fetch('http://localhost:5000/api/auth/profile', {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: largeFormData
    });

    console.log('Large upload response status (expected 400):', largeRes.status);
    const largeData = await largeRes.json();
    console.log('Friendly validation error message:', largeData.message);

    if (largeRes.status !== 400 || !largeData.message.includes('5 MB')) {
      throw new Error('Size limit validation did not return expected 400 error.');
    }

    // Clean up large dummy temp file
    if (fs.existsSync(largeFilePath)) {
      fs.unlinkSync(largeFilePath);
    }

    console.log('\nMulter multipart file upload integration tests completed successfully!');

  } catch (err) {
    console.error('Test failed:', err.message);
  } finally {
    db.end();
  }
}

verifyMulterUploads();
