const request = require('supertest');
const app = require('../app');

const registerAndGetAgent = async (userData = {}) => {
  const agent = request.agent(app);
  const payload = {
    name: userData.name || 'Test User',
    email: userData.email || `user_${Date.now()}_${Math.random()}@example.com`,
    password: userData.password || 'Password123!',
  };

  const res = await agent.post('/api/auth/register').send(payload);
  const csrfToken = res.body?.data?.csrfToken;
  return { agent, res, csrfToken, user: res.body?.data?.user, payload };
};

module.exports = { registerAndGetAgent };
