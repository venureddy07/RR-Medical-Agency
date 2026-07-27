import api from './api.js';

export const contactService = {
  async submitMessage(contactData) {
    const response = await api.post('/contacts', contactData);
    return response.data;
  },

  async getAll(params = {}) {
    const response = await api.get('/contacts', { params });
    return response.data;
  },

  async getDetails(id) {
    const response = await api.get(`/contacts/${id}`);
    return response.data;
  },

  async updateStatus(id, status) {
    const response = await api.put(`/contacts/${id}/status`, { status });
    return response.data;
  },

  async changeCategory(id, category) {
    const response = await api.put(`/contacts/${id}/category`, { category });
    return response.data;
  },

  async changePriority(id, priority) {
    const response = await api.put(`/contacts/${id}/priority`, { priority });
    return response.data;
  },

  async delete(id) {
    const response = await api.delete(`/contacts/${id}`);
    return response.data;
  }
};

export default contactService;
