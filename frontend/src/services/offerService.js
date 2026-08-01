import api from './api.js';

export const offerService = {
  async getAppliedOffers() {
    const response = await api.get('/offers');
    return response.data;
  },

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

  async updateConfigStatus(id, status) {
    const response = await api.patch(`/offers/config/${id}/status`, { status });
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

  async getActiveOffers() {
    const response = await api.get('/offers/active');
    return response.data;
  },

  async removeAppliedOffer(offerId) {
    const response = await api.delete(`/offers/remove/${offerId}`);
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
