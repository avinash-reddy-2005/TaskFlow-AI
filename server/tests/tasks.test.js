const { registerAndGetAgent } = require('./helpers');

describe('Tasks API (/api/tasks)', () => {
  it('supports task CRUD, subtasks, progress calculation, and status updates', async () => {
    const { agent, csrfToken } = await registerAndGetAgent({ email: 'tasks@example.com' });

    const createRes = await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Launch MVP',
        description: 'Ship initial production release',
        priority: 'High',
        status: 'Pending',
        deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        subtasks: [
          { title: 'Configure env vars', completed: true },
          { title: 'Run integration tests', completed: false },
        ],
      });

    expect(createRes.status).toBe(201);
    const taskId = createRes.body.data.task._id;
    expect(createRes.body.data.task.subtaskProgress).toEqual({
      total: 2,
      completed: 1,
      percentage: 50,
    });

    // Add subtask
    const addSubRes = await agent
      .post(`/api/tasks/${taskId}/subtasks`)
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Deploy frontend' });
    expect(addSubRes.status).toBe(201);
    expect(addSubRes.body.data.task.subtasks).toHaveLength(3);

    const secondSubId = addSubRes.body.data.task.subtasks[1]._id;
    const toggleSubRes = await agent
      .patch(`/api/tasks/${taskId}/subtasks/${secondSubId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ completed: true });
    expect(toggleSubRes.status).toBe(200);
    expect(toggleSubRes.body.data.task.subtaskProgress.completed).toBe(2);

    // Status update
    const statusRes = await agent
      .patch(`/api/tasks/${taskId}/status`)
      .set('X-CSRF-Token', csrfToken)
      .send({ status: 'Completed' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.task.status).toBe('Completed');
    expect(statusRes.body.data.task.completedAt).toBeTruthy();

    // Update task details
    const updateRes = await agent
      .put(`/api/tasks/${taskId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Launch MVP v1.1', priority: 'Medium' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.task.title).toBe('Launch MVP v1.1');

    // Delete task
    const delRes = await agent
      .delete(`/api/tasks/${taskId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(delRes.status).toBe(200);

    const afterDel = await agent.get(`/api/tasks/${taskId}`);
    expect(afterDel.status).toBe(404);
  });

  it('prevents cross-user task access and rejects invalid task IDs', async () => {
    const userA = await registerAndGetAgent({ email: 'owner@example.com' });
    const userB = await registerAndGetAgent({ email: 'intruder@example.com' });

    const created = await userA.agent
      .post('/api/tasks')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ title: 'Confidential roadmap' });
    const taskId = created.body.data.task._id;

    const getByB = await userB.agent.get(`/api/tasks/${taskId}`);
    expect(getByB.status).toBe(404);

    const deleteByB = await userB.agent
      .delete(`/api/tasks/${taskId}`)
      .set('X-CSRF-Token', userB.csrfToken);
    expect(deleteByB.status).toBe(404);

    const invalidId = await userA.agent.get('/api/tasks/not-a-valid-id');
    expect(invalidId.status).toBe(400);
  });

  it('supports search, filtering, sorting, pagination, and real dashboard stats', async () => {
    const { agent, csrfToken } = await registerAndGetAgent({ email: 'stats@example.com' });

    const catRes = await agent
      .post('/api/categories')
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Work', color: '#6366f1' });
    const workId = catRes.body.data.category._id;

    const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

    await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Write API documentation',
        description: 'Document all REST endpoints',
        priority: 'High',
        status: 'Pending',
        category: workId,
        deadline: yesterday,
      });

    await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Build Recharts dashboard',
        description: 'Add weekly productivity chart',
        priority: 'Medium',
        status: 'Completed',
        category: workId,
        deadline: tomorrow,
      });

    await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Grocery shopping',
        priority: 'Low',
        status: 'In Progress',
        deadline: tomorrow,
      });

    // Search
    const searchRes = await agent.get('/api/tasks?search=Recharts');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.tasks).toHaveLength(1);
    expect(searchRes.body.data.tasks[0].title).toBe('Build Recharts dashboard');

    // Filter by priority & pagination
    const pageRes = await agent.get('/api/tasks?sortBy=priority&order=desc&page=1&limit=2');
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data.tasks).toHaveLength(2);
    expect(pageRes.body.data.tasks[0].priority).toBe('High');
    expect(pageRes.body.data.pagination.total).toBe(3);
    expect(pageRes.body.data.pagination.totalPages).toBe(2);

    // Stats
    const statsRes = await agent.get('/api/tasks/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.summary).toEqual({
      totalTasks: 3,
      completedTasks: 1,
      pendingTasks: 1,
      inProgressTasks: 1,
      overdueTasks: 1,
      completionPercentage: 33,
    });
    expect(statsRes.body.data.weeklyCompletion).toHaveLength(7);
    expect(statsRes.body.data.byCategory.length).toBeGreaterThanOrEqual(1);
  });
});
