import api from './api.js';

export const activityLogService = {
  /**
   * Retrieves enterprise activity logs with filters.
   */
  async getLogs(filters = {}) {
    const response = await api.get('/activity-logs', { params: filters });
    return response.data;
  }
};

export default activityLogService;
