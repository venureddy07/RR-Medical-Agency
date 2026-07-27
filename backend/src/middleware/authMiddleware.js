import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import db from '../config/database.js';

dotenv.config();

export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'rrmedicalagency_secret_jwt_key_2026_dsa');

      let adminAuthority = 0;
      let delegatedByName = null;
      let delegatedAt = null;

      // Query database dynamically on each request for fresh delegation status
      if (decoded.staff_id) {
        const [staffRows] = await db.query(
          'SELECT admin_authority, delegated_by_name, delegated_at FROM staff WHERE staff_id = ?',
          [decoded.staff_id]
        );
        if (staffRows.length > 0) {
          adminAuthority = staffRows[0].admin_authority || 0;
          delegatedByName = staffRows[0].delegated_by_name || null;
          delegatedAt = staffRows[0].delegated_at || null;
        }
      }

      // Set user details in request
      req.user = {
        user_id: decoded.user_id,
        business_id: decoded.business_id,
        email: decoded.email,
        role: decoded.role,
        secondary_role: decoded.secondary_role,
        account_status: decoded.account_status,
        customer_id: decoded.customer_id,
        staff_id: decoded.staff_id,
        admin_authority: adminAuthority,
        delegated_by_name: delegatedByName,
        delegated_at: delegatedAt
      };

      // Check if user is blocked
      if (req.user.account_status === 'BLOCKED') {
        return res.status(403).json({ 
          message: 'Your business account is currently blocked. Contact RR MEDICAL AGENCY.' 
        });
      }

      next();
    } catch (error) {
      console.error('Auth token validation failed:', error.message);
      return res.status(401).json({ message: 'Not authorized, token validation failed.' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided.' });
  }
};

export default protect;
