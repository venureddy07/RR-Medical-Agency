import api from './api.js';

export const customerService = {
  async getAll(params) {
    const response = await api.get('/customers', { params });
    return response.data;
  },

  async getAllCustomers() {
    const response = await api.get('/customers/active');
    return response.data;
  },

  async getById(id) {
    const response = await api.get(`/customers/${id}`);
    return response.data;
  },

  async updateStatus(id, status) {
    const response = await api.put(`/customers/${id}/status`, { status });
    return response.data;
  },

  async updateProfile(profileData) {
    const response = await api.put('/customers/profile', profileData);
    return response.data;
  },

  async updateDiscount(id, customerType, defaultDiscountPercentage, discountEnabled) {
    const response = await api.put(`/customers/${id}/discount`, {
      customerType,
      defaultDiscountPercentage,
      discountEnabled
    });
    return response.data;
  },

  async deleteCustomer(id) {
    const response = await api.delete(`/customers/${id}`);
    return response.data;
  }
};

export default customerService;
