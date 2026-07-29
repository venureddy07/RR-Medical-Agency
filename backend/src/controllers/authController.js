import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/database.js';
import notificationService from '../services/notificationService.js';
import activityLogService from '../services/activityLogService.js';
import emailService from '../services/emailService.js';
import { processProfilePhotoUpload } from '../utils/fileUpload.js';

const generateToken = (payload) => {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET || 'rrmedicalagency_secret_jwt_key_2026_dsa',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

export const register = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const {
      businessName,
      contactPerson,
      businessType,
      drugLicenseNumber,
      gstNumber,
      phone,
      email,
      address,
      city,
      state,
      pinCode,
      password
    } = req.body;

    // Check if user already exists in USERS table
    const [existingUsers] = await connection.query(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'A user with this email address already exists.' });
    }

    // Check if customer unique licences already exist
    const [existingLicences] = await connection.query(
      'SELECT customer_id FROM customers WHERE drug_license_number = ? OR gst_number = ?',
      [drugLicenseNumber, gstNumber]
    );

    if (existingLicences.length > 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Drug license number or GST number is already registered.' });
    }

    // Create business_id (unique business reference, e.g. RRB2B-12345)
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const businessId = `RRB2B-${randomSuffix}`;

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Insert user
    const [userResult] = await connection.query(
      `INSERT INTO users (business_id, email, password_hash, role, account_status) 
       VALUES (?, ?, ?, 'USER', 'PENDING')`,
      [businessId, email, passwordHash]
    );

    const userId = userResult.insertId;

    // Insert customer record
    const [customerResult] = await connection.query(
      `INSERT INTO customers (user_id, business_name, contact_person, business_type, drug_license_number, gst_number, phone, email, address, city, state, pin_code, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [userId, businessName, contactPerson, businessType, drugLicenseNumber, gstNumber, phone, email, address, city, state, pinCode]
    );

    // Create system notification for admins
    await notificationService.createNotification(
      null, 
      'New Business Account Request', 
      `${businessName} has submitted a request for a business account.`, 
      'INFO'
    );

    await activityLogService.log(
      { user_id: userId, email: email, role: 'USER' },
      'Customer',
      'Create',
      userId,
      `Business registration request submitted for: ${businessName}`
    );

    await connection.commit();

    res.status(201).json({
      message: 'Your account request has been submitted successfully. RR MEDICAL AGENCY will review your business details.',
      businessId,
      email
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const login = async (req, res, next) => {
  try {
    const { emailOrBusinessId, password } = req.body;

    // Fetch user details
    const [users] = await db.query(
      'SELECT * FROM users WHERE email = ? OR business_id = ?',
      [emailOrBusinessId, emailOrBusinessId]
    );

    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials or account does not exist.' });
    }

    const user = users[0];

    // Restrict login identifier type based on account role
    const isStaffRole = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(user.role);
    if (isStaffRole) {
      if (emailOrBusinessId.toLowerCase() !== user.business_id.toLowerCase()) {
        return res.status(401).json({ message: 'Staff accounts must log in using their Staff ID.' });
      }
    } else {
      if (emailOrBusinessId.toLowerCase() !== user.email.toLowerCase()) {
        return res.status(401).json({ message: 'Admin and Customer accounts must log in using their email address.' });
      }
    }

    // Check account status
    if (user.account_status === 'PENDING') {
      return res.status(403).json({ message: 'Your business account is awaiting administrator approval.' });
    }

    if (user.account_status === 'BLOCKED') {
      return res.status(403).json({ message: 'Your business account is currently blocked. Contact RR MEDICAL AGENCY.' });
    }

    
    // Verify password
console.log("=================================");
console.log("Entered Password:", password);
console.log("Hash in Database:", user.password_hash);

const isMatch = await bcrypt.compare(password, user.password_hash);

console.log("Password Match:", isMatch);
console.log("=================================");

if (!isMatch) {
  return res.status(401).json({ message: 'Invalid credentials.' });
}
console.log("User from DB:", user);

    // Join with customer details if role = USER
    let payload = {
      user_id: user.user_id,
      business_id: user.business_id,
      email: user.email,
      role: user.role,
      account_status: user.account_status
    };

    if (user.role === 'USER') {
      const [customers] = await db.query(
        'SELECT customer_id, business_name FROM customers WHERE user_id = ?',
        [user.user_id]
      );
      if (customers.length > 0) {
        payload.customer_id = customers[0].customer_id;
        payload.business_name = customers[0].business_name;
      }
    } else {
      // Joint with staff details for administrative roles
      const [staff] = await db.query(
        'SELECT staff_id, staff_name, staff_role, secondary_role, admin_authority, delegated_by_name, delegated_at FROM staff WHERE user_id = ?',
        [user.user_id]
      );
      if (staff.length > 0) {
        payload.staff_id = staff[0].staff_id;
        payload.staff_name = staff[0].staff_name;
        payload.secondary_role = staff[0].secondary_role || null;
        payload.admin_authority = staff[0].admin_authority || 0;
        payload.delegated_by_name = staff[0].delegated_by_name || null;
        payload.delegated_at = staff[0].delegated_at || null;
      }
    }

    const token = generateToken(payload);

    req.user = payload;
    await activityLogService.log(
      req,
      'Authentication',
      'Login',
      user.user_id,
      'User logged in successfully'
    );

    res.json({
      message: 'Login successful.',
      token,
      user: payload
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const userId = req.user.user_id;

    const [users] = await db.query(
      'SELECT user_id, business_id, email, role, account_status FROM users WHERE user_id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const user = users[0];
    let details = {};

    if (user.role === 'USER') {
      const [customers] = await db.query(
        'SELECT * FROM customers WHERE user_id = ?',
        [userId]
      );
      details = customers[0] || {};
      if (customers.length > 0) {
        user.customer_id = customers[0].customer_id;
        user.business_name = customers[0].business_name;
      }
    } else {
      const [staff] = await db.query(
        'SELECT * FROM staff WHERE user_id = ?',
        [userId]
      );
      details = staff[0] || {};
      if (staff.length > 0) {
        user.staff_id = staff[0].staff_id;
        user.staff_name = staff[0].staff_name;
        user.secondary_role = staff[0].secondary_role || null;
        user.admin_authority = staff[0].admin_authority || 0;
        user.delegated_by_name = staff[0].delegated_by_name || null;
        user.delegated_at = staff[0].delegated_at || null;
      }
    }

    res.json({
      user: {
        ...user,
        details
      }
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    await activityLogService.log(req, 'Authentication', 'Logout', req.user.user_id, 'User logged out of session');
    res.json({ message: 'Logout successful' });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const userId = req.user.user_id;

    // Fetch current user details
    const [users] = await db.query('SELECT password_hash, email FROM users WHERE user_id = ?', [userId]);
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // Compare password
    const isMatch = await bcrypt.compare(oldPassword, users[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Incorrect existing password.' });
    }

    // Validate new password strength
    const hasUppercase = /[A-Z]/.test(newPassword);
    const hasLowercase = /[a-z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);
    const hasSpecial = /[!@#$%^&*(),.?\":{}|<>]/.test(newPassword);
    const hasMinLength = newPassword && newPassword.length >= 8;

    if (!hasMinLength || !hasUppercase || !hasLowercase || !hasNumber || !hasSpecial) {
      return res.status(400).json({ 
        message: 'Password must be at least 8 characters long, contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.' 
      });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const newPasswordHash = await bcrypt.hash(newPassword, salt);

    // Update in database
    await db.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [newPasswordHash, userId]);

    // Log activity
    await activityLogService.log(req, 'Authentication', 'Password Changed', userId, 'User changed account password');

    // Send confirmation email
    await emailService.sendPasswordChangedConfirmation(users[0].email);

    res.json({ message: 'Password changed successfully.' });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { fullName, phone, address, profilePhoto } = req.body;
    const userId = req.user.user_id;
    const role = req.user.role;

    if (role === 'USER') {
      // Customer profile update
      const [current] = await db.query(
        'SELECT contact_person, phone, address, profile_photo FROM customers WHERE user_id = ?',
        [userId]
      );
      if (current.length === 0) {
        return res.status(404).json({ message: 'Customer profile not found.' });
      }

      const old = current[0];

      // Handle profile photo saving
      const photoPath = processProfilePhotoUpload(req, old.profile_photo);

      await db.query(
        `UPDATE customers 
         SET contact_person = ?, phone = ?, address = ?, profile_photo = ? 
         WHERE user_id = ?`,
        [
          fullName || old.contact_person,
          phone || old.phone,
          address !== undefined ? address : old.address,
          photoPath,
          userId
        ]
      );

      // Check what changed and log to Audit logs
      if (photoPath !== old.profile_photo) {
        await activityLogService.log(req, 'Customer', 'Profile Photo Updated', userId, 'Customer updated profile photo');
      }
      if (fullName !== old.contact_person || phone !== old.phone || (address !== undefined && address !== old.address)) {
        await activityLogService.log(req, 'Customer', 'Profile Updated', userId, 'Customer updated profile contact fields');
      }

    } else {
      // Staff profile update
      const [current] = await db.query(
        'SELECT staff_name, phone, address, profile_photo, staff_id FROM staff WHERE user_id = ?',
        [userId]
      );
      if (current.length === 0) {
        return res.status(404).json({ message: 'Staff profile not found.' });
      }

      const old = current[0];

      // Handle profile photo saving
      const photoPath = processProfilePhotoUpload(req, old.profile_photo);

      await db.query(
        `UPDATE staff 
         SET staff_name = ?, phone = ?, address = ?, profile_photo = ? 
         WHERE user_id = ?`,
        [
          fullName || old.staff_name,
          phone || old.phone,
          address !== undefined ? address : old.address,
          photoPath,
          userId
        ]
      );

      // Check what changed and log to Audit logs
      if (photoPath !== old.profile_photo) {
        await activityLogService.log(req, 'Staff', 'Profile Photo Updated', old.staff_id, 'Staff member updated profile photo');
      }
      if (fullName !== old.staff_name || phone !== old.phone || (address !== undefined && address !== old.address)) {
        await activityLogService.log(req, 'Staff', 'Profile Updated', old.staff_id, 'Staff member updated profile details');
      }
    }

    // Return the updated user info (fetch fresh details to sync frontend state)
    const [userRows] = await db.query(
      'SELECT user_id, business_id, email, role, account_status, created_at FROM users WHERE user_id = ?',
      [userId]
    );

    const user = userRows[0];
    let details = {};

    if (user.role === 'USER') {
      const [customers] = await db.query(
        'SELECT * FROM customers WHERE user_id = ?',
        [userId]
      );
      details = customers[0] || {};
      user.customer_id = customers[0]?.customer_id || null;
      user.business_name = customers[0]?.business_name || null;
    } else {
      const [staff] = await db.query(
        'SELECT * FROM staff WHERE user_id = ?',
        [userId]
      );
      details = staff[0] || {};
      user.staff_id = staff[0]?.staff_id || null;
      user.staff_name = staff[0]?.staff_name || null;
      user.secondary_role = staff[0]?.secondary_role || null;
    }

    res.json({
      message: 'Profile updated successfully.',
      user: {
        ...user,
        details
      }
    });

  } catch (error) {
    next(error);
  }
};
