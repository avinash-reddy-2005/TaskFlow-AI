import api from './api';

export const taskService = {
  async getTasks(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const { data } = await api.get('/tasks', { params: cleanParams });
    return data.data;
  },

  async getTask(id) {
    const { data } = await api.get(`/tasks/${id}`);
    return data.data.task;
  },

  async createTask(payload) {
    const { data } = await api.post('/tasks', payload);
    return data.data.task;
  },

  async updateTask(id, payload) {
    const { data } = await api.put(`/tasks/${id}`, payload);
    return data.data.task;
  },

  async updateStatus(id, status) {
    const { data } = await api.patch(`/tasks/${id}/status`, { status });
    return data.data.task;
  },

  async deleteTask(id) {
    const { data } = await api.delete(`/tasks/${id}`);
    return data;
  },

  async addSubtask(taskId, payload) {
    const { data } = await api.post(`/tasks/${taskId}/subtasks`, payload);
    return data.data.task;
  },

  async updateSubtask(taskId, subtaskId, payload) {
    const { data } = await api.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, payload);
    return data.data.task;
  },

  async deleteSubtask(taskId, subtaskId) {
    const { data } = await api.delete(`/tasks/${taskId}/subtasks/${subtaskId}`);
    return data.data.task;
  },

  async getStats() {
    const { data } = await api.get('/tasks/stats');
    return data.data;
  },
};
