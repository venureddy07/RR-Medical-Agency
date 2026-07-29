import notificationService from '../services/notificationService.js';

export const getNotifications = async (req, res, next) => {
  try {
    const userId = req.user.user_id;
    const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(req.user.role);

    const list = await notificationService.getNotifications(userId, isAdmin);
    res.json(list);
  } catch (error) {
    next(error);
  }
};

export const markRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    await notificationService.markAsRead(id);
    res.json({ message: 'Notification marked as read.' });
  } catch (error) {
    next(error);
  }
};

export const markAllRead = async (req, res, next) => {
  try {
    const userId = req.user.user_id;
    const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(req.user.role);

    await notificationService.markAllAsRead(userId, isAdmin);
    res.json({ message: 'All notifications marked as read.' });
  } catch (error) {
    next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    await notificationService.deleteNotification(id);
    res.json({ message: 'Notification deleted.' });
  } catch (error) {
    next(error);
  }
};
