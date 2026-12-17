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

  async googleLogin(credential) {
    const { data } = await api.post('/auth/google', { credential });
    if (data?.data?.csrfToken) setCsrfToken(data.data.csrfToken);
    return data.data;
  },

  async forgotPassword(email) {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data;
  },

  async resetPassword(token, password) {
    const { data } = await api.post(`/auth/reset-password/${token}`, { password });
    if (data?.data?.csrfToken) setCsrfToken(data.data.csrfToken);
    return data.data;
  },
    async setPassword(payload) {
    const { data } = await api.post('/auth/set-password', payload);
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
