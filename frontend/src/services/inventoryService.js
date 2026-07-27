import api from './api.js';

export const inventoryService = {
  async getExpiryAlerts() {
    const response = await api.get('/inventory/expiry-alerts');
    return response.data;
  },

  async getLowStock() {
    const response = await api.get('/inventory/low-stock');
    return response.data;
  },

  async getOutOfStock() {
    const response = await api.get('/inventory/out-of-stock');
    return response.data;
  },

  async getMovements() {
    const response = await api.get('/inventory/movements');
    return response.data;
  },

  async getBatches(medicineId) {
    const response = await api.get(`/inventory/batches/${medicineId}`);
    return response.data;
  },

  async addBatch(batchData) {
    const response = await api.post('/inventory/batches', batchData);
    return response.data;
  },

  async deactivateBatch(id) {
    const response = await api.delete(`/inventory/batches/${id}`);
    return response.data;
  }
};

export default inventoryService;
