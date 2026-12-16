const request = require('supertest');
const app = require('../app');
const { registerAndGetAgent } = require('./helpers');

describe('Auth API (/api/auth)', () => {
  it('registers a new user, sets httpOnly cookie, and hides password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.name).toBe('Alice Johnson');
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.csrfToken).toBeTruthy();

    const cookies = res.headers['set-cookie'] || [];
    const tokenCookie = cookies.find((c) => c.startsWith('token='));
    expect(tokenCookie).toBeDefined();
    expect(tokenCookie).toContain('HttpOnly');
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'duplicate@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'DUPLICATE@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('logs in valid user and rejects invalid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'SecretPassword1',
    });

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword',
    });
    expect(badRes.status).toBe(401);

    const goodRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'SecretPassword1',
    });
    expect(goodRes.status).toBe(200);
    expect(goodRes.body.data.user.email).toBe('bob@example.com');
    expect(goodRes.body.data.user.password).toBeUndefined();
  });

  it('blocks unauthenticated access to protected routes', async () => {
    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(401);

    const tasksRes = await request(app).get('/api/tasks');
    expect(tasksRes.status).toBe(401);
  });

  it('returns current user on GET /api/auth/me and invalidates token on logout', async () => {
    const { agent, csrfToken } = await registerAndGetAgent({ email: 'me@example.com' });

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('me@example.com');

    // Capture raw cookie before logout to verify token revocation even if replayed
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'me@example.com',
      password: 'Password123!',
    });
    const loginCookies = loginRes.headers['set-cookie'];
    const loginCsrf = loginRes.body.data.csrfToken;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', loginCookies)
      .set('X-CSRF-Token', loginCsrf);
    expect(logoutRes.status).toBe(200);

    // Replaying old cookie after logout must fail with 401
    const replayRes = await request(app).get('/api/auth/me').set('Cookie', loginCookies);
    expect(replayRes.status).toBe(401);

    // Original agent cookie still works until it logs out itself
    const stillValid = await agent.get('/api/auth/me');
    expect(stillValid.status).toBe(200);

    await agent.post('/api/auth/logout').set('X-CSRF-Token', csrfToken);
    const afterAgentLogout = await agent.get('/api/auth/me');
    expect(afterAgentLogout.status).toBe(401);
  });

  it('enforces CSRF protection on cookie-authenticated mutations', async () => {
    const { agent } = await registerAndGetAgent({ email: 'csrf@example.com' });

    const noCsrfRes = await agent.post('/api/categories').send({ name: 'Work' });
    expect(noCsrfRes.status).toBe(403);
  });
});
