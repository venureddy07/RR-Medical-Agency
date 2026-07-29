import api from './api.js';

export const supportService = {
  createTicket: async (formData) => {
    const response = await api.post('/support/tickets', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  },

  getTickets: async (filters = {}) => {
    const response = await api.get('/support/tickets', { params: filters });
    return response.data;
  },

  getTicketById: async (id) => {
    const response = await api.get(`/support/tickets/${id}`);
    return response.data;
  },

  addMessage: async (formData) => {
    const response = await api.post('/support/messages', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  },

  updateTicketStatus: async (id, status) => {
    const response = await api.put(`/support/tickets/${id}/status`, { status });
    return response.data;
  },

  assignTicket: async (id, assignedStaffId) => {
    const response = await api.put(`/support/tickets/${id}/assign`, { assignedStaffId });
    return response.data;
  },

  getSupportStats: async () => {
    const response = await api.get('/support/stats');
    return response.data;
  },

  exportCSV: async (filters = {}) => {
    const response = await api.get('/support/tickets/export', {
      params: filters,
      responseType: 'blob'
    });
    return response.data;
  }
};

export default supportService;
