import api from './api.js';

export const orderService = {
  async place(items, notes) {
    const response = await api.post('/orders', { items, notes });
    return response.data;
  },

  async getMyOrders() {
    const response = await api.get('/orders/my-orders');
    return response.data;
  },

  async getCustomerOrders(customerId) {
    const response = await api.get(`/orders/customer/${customerId}`);
    return response.data;
  },

  async getById(id) {
    const response = await api.get(`/orders/${id}`);
    return response.data;
  },

  async getQueues(type) {
    const response = await api.get('/orders/queues', { params: { type } });
    return response.data;
  },

  async accept(id, priority, discountPercentage, creditPeriod) {
  const response = await api.put(`/orders/${id}/accept`, {
    priority,
    discountPercentage,
    creditPeriod
  });

  return response.data;
},

  async updateStatus(id, status, notes) {
    const response = await api.put(`/orders/${id}/status`, { status, notes });
    return response.data;
  },

  async validateReorder(orderId) {
    const response = await api.post('/orders/reorder-validate', { orderId });
    return response.data;
  },

  async applyDiscount(id, discountPercentage, discountType) {
    const response = await api.put(`/orders/${id}/apply-discount`, {
      discountPercentage,
      discountType
    });
    return response.data;
  }
};

export default orderService;
