import api, { setCsrfToken } from './api';

export const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    if (data?.data?.csrfToken) setCsrfToken(data.data.csrfToken);
    return data.data;
  },

  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    if (data?.data?.csrfToken) setCsrfToken(data.data.csrfToken);
    return data.data;
  },

  async logout() {
    const { data } = await api.post('/auth/logout');
    setCsrfToken('');
    return data;
  },

  async getMe() {
    const { data } = await api.get('/auth/me');
    if (data?.data?.csrfToken) setCsrfToken(data.data.csrfToken);
    return data.data;
  },
};
