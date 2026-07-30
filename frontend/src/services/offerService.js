import api from './api.js';

export const offerService = {
  async getConfig() {
    const response = await api.get('/offers/config');
    return response.data;
  },

  async createConfig(data) {
    const response = await api.post('/offers/config', data);
    return response.data;
  },

  async updateConfig(id, data) {
    const response = await api.put(`/offers/config/${id}`, data);
    return response.data;
  },

  async deleteConfig(id) {
    const response = await api.delete(`/offers/config/${id}`);
    return response.data;
  },

  async getCustomerKPIs(customerId) {
    const response = await api.get(`/offers/customer-kpis/${customerId}`);
    return response.data;
  },

  async applyOffer(data) {
    const response = await api.post('/offers/apply', data);
    return response.data;
  },

  async removeAppliedOffer(id) {
    const response = await api.delete(`/offers/apply/${id}`);
    return response.data;
  },

  async getReport(params) {
    const response = await api.get('/offers/report', { params });
    return response.data;
  },

  async getMedicineStockStatus(medicineId) {
    const response = await api.get(`/offers/stock/${medicineId}`);
    return response.data;
  }
};

export default offerService;
