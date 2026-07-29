import api from './api.js';

export const paymentService = {
  async getInvoices(params) {
    const response = await api.get('/payments/invoices', { params });
    return response.data;
  },

  async getInvoiceById(id) {
    const response = await api.get(`/payments/invoices/${id}`);
    return response.data;
  },

  async requestExtension(id) {
    const response = await api.post(`/payments/invoices/${id}/request-extension`);
    return response.data;
  },

  async recordPayment(data) {
    const response = await api.post('/payments/record', data);
    return response.data;
  },

  async payInvoice(data) {
    const response = await api.post('/payments/pay', data);
    return response.data;
  },

  async updateInvoiceStatus(id, status) {
    const response = await api.put(`/payments/invoices/${id}/status`, { status });
    return response.data;
  },

  async getLedger(customerId) {
    const url = customerId ? `/payments/ledger/${customerId}` : '/payments/ledger';
    const response = await api.get(url);
    return response.data;
  },

  async getReports() {
    const response = await api.get('/payments/reports');
    return response.data;
  }
};

export default paymentService;
