import api from './api.js';

export const deliveryService = {
  async getAll(params) {
    const response = await api.get('/deliveries', { params });
    return response.data;
  },

  async getNodesAndEdges() {
    const response = await api.get('/deliveries/nodes-edges');
    return response.data;
  },

  async solveRoute(destination) {
    const response = await api.get('/deliveries/solve-route', { params: { destination } });
    return response.data;
  },

  async assign(id, staffId, deliveryNotes, priority) {
    const response = await api.put(`/deliveries/${id}/assign`, { staffId, deliveryNotes, priority });
    return response.data;
  },

  async updateStatus(id, status) {
    const response = await api.put(`/deliveries/${id}/status`, { status });
    return response.data;
  }
};

export default deliveryService;
