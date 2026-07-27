import db from '../config/database.js';

export const activityLogService = {
  /**
   * Logs an action in the database.
   * @param {Object} reqOrUser - The Express Request object OR a direct user/session object.
   * @param {string} module - 'Authentication' | 'Customer' | 'Staff' | 'Orders' | 'Inventory' | 'Delivery' | 'Discount'
   * @param {string} action - 'Login' | 'Logout' | 'Create' | 'Update' | 'Delete' | 'Approve' | 'Reject' | 'Activate' | 'Deactivate' | 'Assign Role' | 'Reset Password' | 'Apply Discount' | 'Approve Order' | 'Dispatch Order' | 'Deliver Order' | 'Medicine Added' | 'Medicine Updated' | 'Stock Updated'
   * @param {string|number|null} referenceId - Entity ID related to the log (e.g., order_id, customer_id, medicine_id)
   * @param {string} description - Human-readable detail description of the logged action.
   */
  async log(reqOrUser, module, action, referenceId, description) {
    try {
      let userId = null;
      let userName = null;
      let role = null;
      let ipAddress = null;

      if (reqOrUser) {
        // Check if Express request object
        if (reqOrUser.user) {
          userId = reqOrUser.user.user_id;
          userName = reqOrUser.user.staff_name || reqOrUser.user.email || `User #${userId}`;
          role = reqOrUser.user.role;
          ipAddress = reqOrUser.ip || reqOrUser.headers?.['x-forwarded-for'] || reqOrUser.socket?.remoteAddress;
        } else if (reqOrUser.user_id) {
          // Direct user info passed
          userId = reqOrUser.user_id;
          userName = reqOrUser.staff_name || reqOrUser.email || `User #${userId}`;
          role = reqOrUser.role;
          ipAddress = reqOrUser.ip_address || null;
        } else if (reqOrUser.headers) {
          // Request object without req.user (e.g., anonymous / pre-auth)
          ipAddress = reqOrUser.ip || reqOrUser.headers?.['x-forwarded-for'] || reqOrUser.socket?.remoteAddress;
        }
      }

      // Safe truncate IP address to fit in column (VARCHAR(50))
      if (ipAddress) {
        ipAddress = String(ipAddress).substring(0, 50);
      }

      await db.query(
        `INSERT INTO activity_logs (user_id, user_name, role, module, action, reference_id, description, ip_address) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          userName ? String(userName).substring(0, 100) : null,
          role ? String(role).substring(0, 50) : null,
          String(module).substring(0, 50),
          String(action).substring(0, 50),
          referenceId ? String(referenceId).substring(0, 50) : null,
          description,
          ipAddress
        ]
      );
      
      console.log(`[AUDIT LOG] Module: ${module}, Action: ${action}, Ref: ${referenceId}, User: ${userName || 'System/Guest'}, Desc: ${description}`);
    } catch (error) {
      console.error('Failed to write audit activity log:', error.message);
    }
  }
};

export default activityLogService;
