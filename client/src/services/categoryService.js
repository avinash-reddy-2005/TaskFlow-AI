import api from './api';

export const categoryService = {
  async getCategories() {
    const { data } = await api.get('/categories');
    return data.data.categories;
  },

  async createCategory(payload) {
    const { data } = await api.post('/categories', payload);
    return data.data.category;
  },

  async updateCategory(id, payload) {
    const { data } = await api.put(`/categories/${id}`, payload);
    return data.data.category;
  },

  async deleteCategory(id, reassignTo) {
    const params = reassignTo ? { reassignTo } : undefined;
    const { data } = await api.delete(`/categories/${id}`, { params });
    return data;
  },
};
