import db from '../config/database.js';
import bcrypt from 'bcryptjs';
import activityLogService from '../services/activityLogService.js';
import { processProfilePhotoUpload } from '../utils/fileUpload.js';

const getRoleLevel = (role, adminAuthority) => {
  if (role === 'SUPER_ADMIN') return 4;
  if (role === 'ADMIN') return 3;
  if (adminAuthority === 1) return 2;
  if (['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(role)) return 1;
  return 0;
};

const getUserMaxLevel = (role, secondaryRole, adminAuthority) => {
  const primaryLvl = getRoleLevel(role, adminAuthority);
  const secondaryLvl = secondaryRole ? getRoleLevel(secondaryRole, adminAuthority) : 0;
  return Math.max(primaryLvl, secondaryLvl);
};


const validateHierarchy = async (req, res, targetStaff, actionName) => {
  const reqLevel = getUserMaxLevel(req.user.role, req.user.secondary_role, req.user.admin_authority);
  const targetLevel = getUserMaxLevel(targetStaff.staff_role, targetStaff.secondary_role, targetStaff.admin_authority);

  if (reqLevel === 4) return true; // SUPER_ADMIN can manage everyone

  if (reqLevel <= targetLevel) {
    const isTargetAdminOrSuper = targetLevel >= 3;
    const isReqDelegated = req.user.admin_authority === 1;

    if (isReqDelegated && isTargetAdminOrSuper) {
      const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
      const desc = `Unauthorized action attempt by delegated admin ${req.user.staff_name || 'N/A'} (Staff ID: ${req.user.business_id || 'N/A'}, Original Role: ${req.user.role}) on target account: ${targetStaff.staff_name} (Staff ID: ${targetStaff.business_id}, Role: ${targetStaff.staff_role}). Action attempted: ${actionName}. IP Address: ${ipAddress}`;
      
      await activityLogService.log(
        req,
        'Staff',
        'Unauthorized Administrative Action Attempt',
        targetStaff.staff_id,
        desc
      );

      res.status(403).json({
        message: 'You do not have permission to manage ADMIN or SUPER_ADMIN accounts.'
      });
      return false;
    }

    res.status(403).json({
      message: 'Forbidden: You cannot modify an account of equal or higher administrative level.'
    });
    return false;
  }

  return true;
};

export const getAllStaff = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT s.*, u.email, u.account_status, u.business_id
       FROM staff s
       JOIN users u ON s.user_id = u.user_id
       ORDER BY s.staff_name ASC`
    );

    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const addStaff = async (req, res, next) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const { staffName, email, phone, role, secondaryRole, roles, password, staffId, address, department, profilePhoto } = req.body;

    // Check if email already exists
    const [existing] = await connection.query(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        message: 'User with this email already exists.'
      });
    }

    // Role calculations
    let primaryRole = role;
    let secRole = secondaryRole || null;

    if (Array.isArray(roles)) {
      primaryRole = roles[0] || null;
      secRole = roles[1] || null;
    }

    if (primaryRole === 'ADMIN' || primaryRole === 'SUPER_ADMIN') {
      secRole = null;
    } else if (secRole === 'None' || secRole === 'NONE' || secRole === 'null' || secRole === '') {
      secRole = null;
    }

    // Reject any request to create SUPER_ADMIN with 403 Forbidden
    if (primaryRole === 'SUPER_ADMIN' || secRole === 'SUPER_ADMIN') {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Creating SUPER_ADMIN is restricted.' });
    }

    // Role validations
    const allowedRoles = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'];
    const activeRoles = [primaryRole, secRole].filter(Boolean);

    if (activeRoles.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'At least one role must be assigned.' });
    }
    if (activeRoles.length > 2) {
      await connection.rollback();
      return res.status(400).json({ message: 'Maximum of two roles can be assigned.' });
    }
    if (new Set(activeRoles).size !== activeRoles.length) {
      await connection.rollback();
      return res.status(400).json({ message: 'Duplicate roles are not allowed.' });
    }
    for (const r of activeRoles) {
      if (r !== 'ADMIN' && r !== 'SUPER_ADMIN' && !allowedRoles.includes(r)) {
        await connection.rollback();
        return res.status(400).json({ message: `Invalid staff role: ${r}` });
      }
    }

    const targetLevel = getUserMaxLevel(primaryRole, secRole, 0);
    const reqLevel = getUserMaxLevel(req.user.role, req.user.secondary_role, req.user.admin_authority);

    if (reqLevel !== 4 && targetLevel >= reqLevel) {
      const isReqDelegated = req.user.admin_authority === 1;
      const isTargetAdminOrSuper = targetLevel >= 3;

      if (isReqDelegated && isTargetAdminOrSuper) {
        const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
        const desc = `Unauthorized action attempt by delegated admin ${req.user.staff_name || 'N/A'} (Staff ID: ${req.user.business_id || 'N/A'}, Original Role: ${req.user.role}) on target account: New Account (Role: ${primaryRole}${secRole ? `, ${secRole}` : ''}). Action attempted: Create Account. IP Address: ${ipAddress}`;
        
        await activityLogService.log(
          req,
          'Staff',
          'Unauthorized Administrative Action Attempt',
          null,
          desc
        );

        await connection.rollback();
        return res.status(403).json({
          message: 'You do not have permission to manage ADMIN or SUPER_ADMIN accounts.'
        });
      }

      await connection.rollback();
      return res.status(403).json({
        message: 'Forbidden: You cannot create an account of equal or higher administrative level.'
      });
    }

    // Determine and validate Business ID based on primary role
    const isStaffRole = allowedRoles.includes(primaryRole);
    let businessId;

    if (isStaffRole) {
      if (!staffId) {
        await connection.rollback();
        return res.status(400).json({ message: 'Staff ID is required.' });
      }

      let prefix = '';
      if (primaryRole === 'ACCOUNTS_MANAGER') prefix = 'AM';
      else if (primaryRole === 'DELIVERY_MANAGER') prefix = 'DM';
      else if (primaryRole === 'INVENTORY_MANAGER') prefix = 'IM';
      else if (primaryRole === 'ORDER_MANAGER') prefix = 'OM';

      const regex = new RegExp(`^${prefix}\\d+$`);
      if (!regex.test(staffId)) {
        await connection.rollback();
        return res.status(400).json({ 
          message: `Invalid Staff ID format. For ${primaryRole.replace('_', ' ')}, it must start with '${prefix}' followed by digits.` 
        });
      }

      // Check Staff ID uniqueness in users table
      const [existingStaffId] = await connection.query(
        'SELECT user_id FROM users WHERE business_id = ?',
        [staffId]
      );

      if (existingStaffId.length > 0) {
        await connection.rollback();
        return res.status(400).json({ message: 'Staff ID already exists.' });
      }

      businessId = staffId;
    } else {
      // Non-staff roles (e.g. ADMIN) use auto-generated ID
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      businessId = `RRA-${randomSuffix}`;
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user account
    const [userResult] = await connection.query(
      `INSERT INTO users
      (business_id, email, password_hash, role, account_status)
      VALUES (?, ?, ?, ?, 'ACTIVE')`,
      [businessId, email, passwordHash, primaryRole]
    );

    const userId = userResult.insertId;

    // Create staff profile
    await connection.query(
      `INSERT INTO staff
      (user_id, staff_name, phone, staff_role, secondary_role, address, department, profile_photo, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`,
      [userId, staffName, phone, primaryRole, secRole, address || null, department || null, profilePhoto || null]
    );

    await activityLogService.log(req, 'Staff', 'Create', userId, `New staff member added: ${staffName} with role ${primaryRole}${secRole ? ` and ${secRole}` : ''}`);

    await connection.commit();

    res.status(201).json({
      message: 'Staff member added successfully.'
    });

  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const activateStaff = async (req, res, next) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const { id } = req.params;

    const [staffRows] = await connection.query(
      'SELECT s.*, u.email as user_email FROM staff s JOIN users u ON s.user_id = u.user_id WHERE s.staff_id = ?',
      [id]
    );

    if (staffRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        message: 'Staff member not found.'
      });
    }

    const staff = staffRows[0];

    const isAllowed = await validateHierarchy(req, res, staff, 'Activate');
    if (!isAllowed) {
      await connection.rollback();
      return;
    }

    // Activate staff table
    await connection.query(
      'UPDATE staff SET status = "ACTIVE" WHERE staff_id = ?',
      [id]
    );

    // Activate users table
    await connection.query(
      'UPDATE users SET account_status = "ACTIVE" WHERE user_id = ?',
      [staff.user_id]
    );

    await activityLogService.log(req, 'Staff', 'Activate', id, 'Staff profile status changed to ACTIVE');

    await connection.commit();

    res.json({
      message: 'Staff member activated successfully.'
    });

  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const deactivateStaff = async (req, res, next) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const { id } = req.params;

    const [staffRows] = await connection.query(
      'SELECT s.*, u.email as user_email FROM staff s JOIN users u ON s.user_id = u.user_id WHERE s.staff_id = ?',
      [id]
    );

    if (staffRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        message: 'Staff member not found.'
      });
    }

    const staff = staffRows[0];

    const isAllowed = await validateHierarchy(req, res, staff, 'Deactivate');
    if (!isAllowed) {
      await connection.rollback();
      return;
    }

    // Prevent self deactivation
    if (staff.user_id === req.user.user_id) {
      await connection.rollback();
      return res.status(400).json({
        message: 'You cannot deactivate your own account.'
      });
    }

    // Deactivate staff
    await connection.query(
      'UPDATE staff SET status = "INACTIVE" WHERE staff_id = ?',
      [id]
    );

    // Block login
    await connection.query(
      'UPDATE users SET account_status = "BLOCKED" WHERE user_id = ?',
      [staff.user_id]
    );

    await activityLogService.log(req, 'Staff', 'Deactivate', id, 'Staff profile status changed to INACTIVE (Blocked)');

    await connection.commit();

    res.json({
      message: 'Staff member deactivated successfully.'
    });

  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const deleteStaff = async (req, res, next) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const { id } = req.params;

    // Get staff details
    const [staffRows] = await connection.query(
      'SELECT s.*, u.email as user_email FROM staff s JOIN users u ON s.user_id = u.user_id WHERE s.staff_id = ?',
      [id]
    );

    if (staffRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        message: 'Staff member not found.'
      });
    }

    const staff = staffRows[0];

    const isAllowed = await validateHierarchy(req, res, staff, 'Delete');
    if (!isAllowed) {
      await connection.rollback();
      return;
    }

    // Prevent deleting yourself
    if (staff.user_id === req.user.user_id) {
      await connection.rollback();
      return res.status(400).json({
        message: 'You cannot delete your own account.'
      });
    }

    // Prevent deleting SUPER_ADMIN
    if (staff.staff_role === 'SUPER_ADMIN') {
      await connection.rollback();
      return res.status(403).json({
        message: 'SUPER_ADMIN account cannot be deleted.'
      });
    }

    // Delete staff profile
    await connection.query(
      'DELETE FROM staff WHERE staff_id = ?',
      [id]
    );

    // Delete user account
    await connection.query(
      'DELETE FROM users WHERE user_id = ?',
      [staff.user_id]
    );

    await activityLogService.log(req, 'Staff', 'Delete', id, `Staff profile deleted: ${staff.staff_name} (${staff.staff_role})`);

    await connection.commit();

    res.json({
      message: 'Staff member deleted successfully.'
    });

  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const updateStaff = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { staffName, email, phone, address, department, profilePhoto, role, secondaryRole, roles, status, staffId } = req.body;

    // Fetch existing staff details
    const [staffRows] = await connection.query(
      `SELECT s.*, u.email as user_email, u.role as user_role, u.account_status, u.business_id, u.user_id 
       FROM staff s 
       JOIN users u ON s.user_id = u.user_id 
       WHERE s.staff_id = ? FOR UPDATE`,
      [id]
    );

    if (staffRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Staff member not found.' });
    }

    const currentStaff = staffRows[0];

    const isAllowed = await validateHierarchy(req, res, currentStaff, 'Edit Profile');
    if (!isAllowed) {
      await connection.rollback();
      return;
    }

    let primaryRole = role || currentStaff.staff_role;
    let secRole = secondaryRole !== undefined ? secondaryRole : currentStaff.secondary_role;

    if (Array.isArray(roles)) {
      primaryRole = roles[0] || null;
      secRole = roles[1] || null;
    }

    if (primaryRole === 'ADMIN' || primaryRole === 'SUPER_ADMIN') {
      secRole = null;
    } else if (secRole === 'None' || secRole === 'NONE' || secRole === 'null' || secRole === '') {
      secRole = null;
    }

    // Validate that update doesn't promote target beyond requester's level
    const reqLevel = getUserMaxLevel(req.user.role, req.user.secondary_role, req.user.admin_authority);
    const newTargetLevel = getUserMaxLevel(primaryRole, secRole, currentStaff.admin_authority);
    if (reqLevel !== 4 && newTargetLevel >= reqLevel) {
      const isReqDelegated = req.user.admin_authority === 1;
      const isTargetAdminOrSuper = newTargetLevel >= 3;

      if (isReqDelegated && isTargetAdminOrSuper) {
        const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
        const desc = `Unauthorized action attempt by delegated admin ${req.user.staff_name || 'N/A'} (Staff ID: ${req.user.business_id || 'N/A'}, Original Role: ${req.user.role}) on target account: ${currentStaff.staff_name} (Staff ID: ${currentStaff.business_id}, Role: ${currentStaff.staff_role}). Action attempted: Change Role. IP Address: ${ipAddress}`;
        
        await activityLogService.log(
          req,
          'Staff',
          'Unauthorized Administrative Action Attempt',
          currentStaff.staff_id,
          desc
        );

        await connection.rollback();
        return res.status(403).json({
          message: 'You do not have permission to manage ADMIN or SUPER_ADMIN accounts.'
        });
      }

      await connection.rollback();
      return res.status(403).json({
        message: 'Forbidden: You cannot modify an account to an administrative level equal or higher than yours.'
      });
    }

    // Reject any request to update role to SUPER_ADMIN with 403 Forbidden
    if (primaryRole === 'SUPER_ADMIN' || secRole === 'SUPER_ADMIN') {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Updating role to SUPER_ADMIN is restricted.' });
    }

    // Role validations
    const allowedRoles = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'];
    const activeRoles = [primaryRole, secRole].filter(Boolean);

    if (activeRoles.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'At least one role must be assigned.' });
    }
    if (activeRoles.length > 2) {
      await connection.rollback();
      return res.status(400).json({ message: 'Maximum of two roles can be assigned.' });
    }
    if (new Set(activeRoles).size !== activeRoles.length) {
      await connection.rollback();
      return res.status(400).json({ message: 'Duplicate roles are not allowed.' });
    }
    for (const r of activeRoles) {
      if (r !== 'ADMIN' && r !== 'SUPER_ADMIN' && !allowedRoles.includes(r)) {
        await connection.rollback();
        return res.status(400).json({ message: `Invalid staff role: ${r}` });
      }
    }

    // Validate email uniqueness
    if (email && email !== currentStaff.user_email) {
      const [dupEmail] = await connection.query('SELECT user_id FROM users WHERE email = ?', [email]);
      if (dupEmail.length > 0) {
        await connection.rollback();
        return res.status(400).json({ message: 'Email address is already registered.' });
      }
    }

    // Validate Staff ID format and uniqueness
    const checkStaffId = staffId || currentStaff.business_id;
    if (checkStaffId !== currentStaff.business_id) {
      const isStaffRole = allowedRoles.includes(primaryRole);
      if (isStaffRole) {
        let prefix = '';
        if (primaryRole === 'ACCOUNTS_MANAGER') prefix = 'AM';
        else if (primaryRole === 'DELIVERY_MANAGER') prefix = 'DM';
        else if (primaryRole === 'INVENTORY_MANAGER') prefix = 'IM';
        else if (primaryRole === 'ORDER_MANAGER') prefix = 'OM';

        const regex = new RegExp(`^${prefix}\\d+$`);
        if (!regex.test(checkStaffId)) {
          await connection.rollback();
          return res.status(400).json({ 
            message: `Invalid Staff ID format. For ${primaryRole.replace('_', ' ')}, it must start with '${prefix}' followed by digits.` 
          });
        }
      }

      const [dupId] = await connection.query('SELECT user_id FROM users WHERE business_id = ?', [checkStaffId]);
      if (dupId.length > 0) {
        await connection.rollback();
        return res.status(400).json({ message: 'Staff ID already exists.' });
      }
    }

    // Compare fields and record Audit logs
    const auditLogs = [];
    const recordChange = (field, oldVal, newVal) => {
      const cleanOld = oldVal === undefined || oldVal === null ? 'N/A' : String(oldVal);
      const cleanNew = newVal === undefined || newVal === null ? 'N/A' : String(newVal);
      if (cleanOld !== cleanNew) {
        auditLogs.push({ field, oldVal: cleanOld, newVal: cleanNew });
      }
    };

    recordChange('Staff Name', currentStaff.staff_name, staffName);
    recordChange('Email', currentStaff.user_email, email);
    recordChange('Phone', currentStaff.phone, phone);
    recordChange('Address', currentStaff.address, address);
    recordChange('Department', currentStaff.department, department);
    recordChange('Profile Photo', currentStaff.profile_photo, profilePhoto);
    recordChange('Status', currentStaff.status, status);
    recordChange('Primary Role', currentStaff.staff_role, primaryRole);
    recordChange('Secondary Role', currentStaff.secondary_role, secRole);
    recordChange('Staff ID', currentStaff.business_id, checkStaffId);

    for (const c of auditLogs) {
      const desc = `Field '${c.field}' changed from '${c.oldVal}' to '${c.newVal}' during profile edit for staff member '${staffName || currentStaff.staff_name}'`;
      await activityLogService.log(req, 'Staff', 'Update', id, desc);
    }

    // Update users table
    await connection.query(
      `UPDATE users 
       SET email = ?, role = ?, account_status = ?, business_id = ?
       WHERE user_id = ?`,
      [
        email || currentStaff.user_email,
        primaryRole,
        status === 'ACTIVE' ? 'ACTIVE' : 'BLOCKED',
        checkStaffId,
        currentStaff.user_id
      ]
    );

    // Handle profile photo saving
    const photoPath = processProfilePhotoUpload(req, currentStaff.profile_photo);

    // Update staff table
    await connection.query(
      `UPDATE staff 
       SET staff_name = ?, phone = ?, address = ?, department = ?, profile_photo = ?, staff_role = ?, secondary_role = ?, status = ?
       WHERE staff_id = ?`,
      [
        staffName || currentStaff.staff_name,
        phone || currentStaff.phone,
        address !== undefined ? address : currentStaff.address,
        department !== undefined ? department : currentStaff.department,
        photoPath,
        primaryRole,
        secRole,
        status || currentStaff.status,
        id
      ]
    );

    await connection.commit();
    res.json({ 
      message: 'Staff profile updated successfully.',
      profilePhoto: photoPath
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const resetStaffPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    const [staffRows] = await db.query(
      `SELECT s.*, u.email as user_email, u.role as user_role, u.user_id 
       FROM staff s 
       JOIN users u ON s.user_id = u.user_id 
       WHERE s.staff_id = ?`,
      [id]
    );

    if (staffRows.length === 0) {
      return res.status(404).json({ message: 'Staff member not found.' });
    }

    const staff = staffRows[0];

    const isAllowed = await validateHierarchy(req, res, staff, 'Reset Password');
    if (!isAllowed) {
      return;
    }

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    // Update user password
    await db.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [passwordHash, staff.user_id]);

    // Log password reset action
    await activityLogService.log(req, 'Staff', 'Reset Password', id, `Password reset performed for staff member '${staff.staff_name}'`);

    res.json({ message: 'Staff password reset successfully.' });
  } catch (error) {
    next(error);
  }
};

import notificationService from '../services/notificationService.js';

export const toggleAdminAuthority = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { enable } = req.body;

    const isReqDelegated = req.user.admin_authority === 1;
    if (isReqDelegated) {
      const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
      const desc = `Unauthorized action attempt by delegated admin ${req.user.staff_name || 'N/A'} (Staff ID: ${req.user.business_id || 'N/A'}, Original Role: ${req.user.role}). Action attempted: ${enable ? 'Grant Authority' : 'Revoke Authority'}. IP Address: ${ipAddress}`;
      
      await activityLogService.log(
        req,
        'Staff',
        'Unauthorized Administrative Action Attempt',
        id,
        desc
      );

      await connection.rollback();
      return res.status(403).json({
        message: 'You do not have permission to manage ADMIN or SUPER_ADMIN accounts.'
      });
    }

    if (req.user.role !== 'SUPER_ADMIN') {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Only SUPER_ADMIN can grant or revoke Admin Authority.' });
    }

    const [staffRows] = await connection.query(
      'SELECT s.*, u.email FROM staff s JOIN users u ON s.user_id = u.user_id WHERE s.staff_id = ? FOR UPDATE',
      [id]
    );

    if (staffRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Staff member not found.' });
    }

    const staff = staffRows[0];

    // Validation: Only manager roles can receive delegation
    const eligibleRoles = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'];
    if (!eligibleRoles.includes(staff.staff_role)) {
      await connection.rollback();
      return res.status(400).json({ message: 'Only manager roles (Order, Inventory, or Delivery) are eligible for Admin Authority.' });
    }

    const isEnabled = enable ? 1 : 0;
    const superAdminName = req.user.staff_name || 'SUPER_ADMIN';

    // Update database fields
    await connection.query(
      'UPDATE staff SET admin_authority = ?, delegated_by_name = ?, delegated_at = ? WHERE staff_id = ?',
      [
        isEnabled,
        enable ? superAdminName : null,
        enable ? new Date() : null,
        id
      ]
    );

    // Record activity log
    await activityLogService.log(
      req,
      'Staff',
      enable ? 'Granted Delegated Admin Authority' : 'Revoked Delegated Admin Authority',
      id,
      `Delegated Admin Authority ${enable ? 'granted to' : 'revoked from'} employee: ${staff.staff_name} (Staff ID: ${staff.business_id}, Original Role: ${staff.staff_role}) by SUPER_ADMIN`
    );

    await connection.commit();

    // Dispatch employee notification after committing transaction to prevent InnoDB foreign key lock blocks
    try {
      await notificationService.createNotification(
        staff.user_id,
        enable ? 'Delegated Admin Authority Granted' : 'Delegated Admin Authority Revoked',
        enable 
          ? 'SUPER_ADMIN has granted you administrative authority.' 
          : 'Your delegated administrative authority has been removed by SUPER_ADMIN.',
        'INFO'
      );
    } catch (notifErr) {
      console.error('Failed to create delegation notification:', notifErr.message);
    }

    res.json({
      message: `Delegated Admin Authority successfully ${enable ? 'granted' : 'revoked'}.`,
      admin_authority: isEnabled,
      delegated_by_name: enable ? superAdminName : null,
      delegated_at: enable ? new Date() : null
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};