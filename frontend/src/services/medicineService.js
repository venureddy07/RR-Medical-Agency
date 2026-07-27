import api from './api.js';

export const medicineService = {
  async getAll(params) {
    const response = await api.get('/medicines', { params });
    return response.data;
  },

  async getAutocomplete(query) {
    const response = await api.get('/medicines/autocomplete', { params: { q: query } });
    return response.data;
  },

  async getById(id) {
    const response = await api.get(`/medicines/${id}`);
    return response.data;
  },

  async add(data) {
    const response = await api.post('/medicines', data);
    return response.data;
  },

  async update(id, data) {
    const response = await api.put(`/medicines/${id}`, data);
    return response.data;
  },

  async delete(id) {
    const response = await api.delete(`/medicines/${id}`);
    return response.data;
  }
};

export default medicineService;
