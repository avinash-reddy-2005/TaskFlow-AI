import api from './api';

export const aiService = {
  async getStatus() {
    const { data } = await api.get('/ai/status');
    return data.data;
  },

  async generateDescription(payload) {
    const { data } = await api.post('/ai/generate-description', payload);
    return data.data;
  },

  async breakdownTask(payload) {
    const { data } = await api.post('/ai/breakdown-task', payload);
    return data.data;
  },

  async getProductivitySuggestions(payload = {}) {
    const { data } = await api.post('/ai/productivity-suggestions', payload);
    return data.data;
  },
};
