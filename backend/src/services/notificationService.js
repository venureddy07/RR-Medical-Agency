import db from '../config/database.js';

export const notificationService = {
  /**
   * Creates a notification in the database.
   * @param {number|null} userId - Recipient user_id (NULL for public/all admins)
   * @param {string} title - Title text
   * @param {string} message - Detail message
   * @param {string} type - 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR'
   */
  async createNotification(userId, title, message, type = 'INFO') {
    try {
      const [result] = await db.query(
        `INSERT INTO notifications (user_id, title, message, type, is_read) 
         VALUES (?, ?, ?, ?, FALSE)`,
        [userId, title, message, type]
      );
      return result.insertId;
    } catch (error) {
      console.error("Failed to create notification:", error.message);
      return null;
    }
  },

  /**
   * Fetches notifications for a specific user.
   * If role is admin/staff, we fetch admin notifications (where user_id is NULL or is their specific ID).
   */
  async getNotifications(userId, isAdmin = false) {
    let query = `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`;
    let params = [userId];

    if (isAdmin) {
      // Admins see notifications directed to them AND system-wide notifications (user_id is NULL or specific admin ID)
      query = `SELECT * FROM notifications WHERE user_id IS NULL OR user_id = ? ORDER BY created_at DESC LIMIT 50`;
    }

    const [rows] = await db.query(query, params);
    return rows;
  },

  async markAsRead(notificationId) {
    await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE notification_id = ?',
      [notificationId]
    );
  },

  async markAllAsRead(userId, isAdmin = false) {
    if (isAdmin) {
      await db.query(
        'UPDATE notifications SET is_read = TRUE WHERE user_id IS NULL OR user_id = ?',
        [userId]
      );
    } else {
      await db.query(
        'UPDATE notifications SET is_read = TRUE WHERE user_id = ?',
        [userId]
      );
    }
  },

  async deleteNotification(notificationId) {
    await db.query(
      'DELETE FROM notifications WHERE notification_id = ?',
      [notificationId]
    );
  }
};

export default notificationService;
