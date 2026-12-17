const { registerAndGetAgent } = require('./helpers');
const { DEFAULT_CATEGORIES } = require('../constants/defaultCategories');

describe('Categories API (/api/categories)', () => {
  it('seeds 20 expanded default productivity categories for newly registered users', async () => {
    const { agent } = await registerAndGetAgent({ email: 'seeded@example.com' });

    const listRes = await agent.get('/api/categories');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.categories.length).toBe(DEFAULT_CATEGORIES.length);

    const names = listRes.body.data.categories.map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining(['Work', 'Personal', 'Education', 'Development', 'Health & Fitness', 'Other'])
    );
  });

  it('supports full category CRUD and prevents duplicate names per user', async () => {
    const { agent, csrfToken } = await registerAndGetAgent({ email: 'cat@example.com' });

    const createRes = await agent
      .post('/api/categories')
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Engineering', color: '#2563eb' });

    expect(createRes.status).toBe(201);
    const categoryId = createRes.body.data.category._id;
    expect(createRes.body.data.category.name).toBe('Engineering');

    // Duplicate check (case-insensitive)
    const dupRes = await agent
      .post('/api/categories')
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'engineering', color: '#10b981' });
    expect(dupRes.status).toBe(409);

    // List includes defaults + custom
    const listRes = await agent.get('/api/categories');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.categories).toHaveLength(DEFAULT_CATEGORIES.length + 1);

    // Update
    const updateRes = await agent
      .put(`/api/categories/${categoryId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Platform Engineering', color: '#10b981' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.category.name).toBe('Platform Engineering');

    // Delete
    const deleteRes = await agent
      .delete(`/api/categories/${categoryId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(deleteRes.status).toBe(200);
  });

  it('prevents deleting a category assigned to tasks unless reassignTo is specified', async () => {
    const { agent, csrfToken } = await registerAndGetAgent({ email: 'catguard@example.com' });

    const catRes = await agent
      .post('/api/categories')
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Custom Sprint', color: '#8b5cf6' });
    const categoryId = catRes.body.data.category._id;

    const taskRes = await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Design dashboard cards', category: categoryId });
    expect(taskRes.status).toBe(201);

    const blockedDelete = await agent
      .delete(`/api/categories/${categoryId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(blockedDelete.status).toBe(409);

    const safeUnassignDelete = await agent
      .delete(`/api/categories/${categoryId}?reassignTo=unassign`)
      .set('X-CSRF-Token', csrfToken);
    expect(safeUnassignDelete.status).toBe(200);

    const updatedTask = await agent.get(`/api/tasks/${taskRes.body.data.task._id}`);
    expect(updatedTask.body.data.task.category).toBeNull();
  });

  it('isolates categories between users', async () => {
    const userA = await registerAndGetAgent({ email: 'usera_cat@example.com' });
    const userB = await registerAndGetAgent({ email: 'userb_cat@example.com' });

    const catA = await userA.agent
      .post('/api/categories')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ name: 'Private A' });
    const catAId = catA.body.data.category._id;

    const listB = await userB.agent.get('/api/categories');
    expect(listB.body.data.categories.some((c) => c.name === 'Private A')).toBe(false);

    const editByB = await userB.agent
      .put(`/api/categories/${catAId}`)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ name: 'Hacked' });
    expect(editByB.status).toBe(404);
  });
});
