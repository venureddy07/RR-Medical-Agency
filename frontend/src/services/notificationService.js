import api from './api.js';

export const notificationService = {
  async getAll() {
    const response = await api.get('/notifications');
    return response.data;
  },

  async markRead(id) {
    const response = await api.put(`/notifications/${id}/read`);
    return response.data;
  },

  async markAllRead() {
    const response = await api.put('/notifications/mark-all');
    return response.data;
  },

  async delete(id) {
    const response = await api.delete(`/notifications/${id}`);
    return response.data;
  }
};

export default notificationService;
