const { registerAndGetAgent } = require('./helpers');

describe('Tasks API (/api/tasks)', () => {
  it('automatically synchronizes parent task status with subtasks and preserves manual status without subtasks', async () => {
    const { agent, csrfToken } = await registerAndGetAgent({ email: 'sync@example.com' });

    // Create task with 1/2 completed subtasks -> automatically In Progress (50%)
    const createRes = await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Build Portfolio Website',
        priority: 'High',
        status: 'Pending',
        subtasks: [
          { title: 'Design homepage', completed: true },
          { title: 'Build navigation', completed: false },
        ],
      });

    expect(createRes.status).toBe(201);
    const taskId = createRes.body.data.task._id;
    expect(createRes.body.data.task.status).toBe('In Progress');
    expect(createRes.body.data.task.subtaskProgress).toEqual({
      total: 2,
      completed: 1,
      percentage: 50,
    });

    // Manual PATCH /status must be rejected while subtasks exist
    const blockedStatus = await agent
      .patch(`/api/tasks/${taskId}/status`)
      .set('X-CSRF-Token', csrfToken)
      .send({ status: 'Completed' });
    expect(blockedStatus.status).toBe(400);

    // Complete second subtask -> parent becomes Completed (100%)
    const sub2Id = createRes.body.data.task.subtasks[1]._id;
    const completeAllRes = await agent
      .patch(`/api/tasks/${taskId}/subtasks/${sub2Id}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ completed: true });
    expect(completeAllRes.status).toBe(200);
    expect(completeAllRes.body.data.task.status).toBe('Completed');
    expect(completeAllRes.body.data.task.completedAt).toBeTruthy();
    expect(completeAllRes.body.data.task.subtaskProgress.percentage).toBe(100);

    // Add a new uncompleted subtask -> parent reverts to In Progress
    const addSubRes = await agent
      .post(`/api/tasks/${taskId}/subtasks`)
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Test responsiveness' });
    expect(addSubRes.status).toBe(201);
    expect(addSubRes.body.data.task.status).toBe('In Progress');
    expect(addSubRes.body.data.task.completedAt).toBeNull();

    // Uncheck remaining subtasks -> parent becomes Pending (0%)
    const sub1Id = addSubRes.body.data.task.subtasks[0]._id;
    await agent
      .patch(`/api/tasks/${taskId}/subtasks/${sub1Id}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ completed: false });
    const zeroCompletedRes = await agent
      .patch(`/api/tasks/${taskId}/subtasks/${sub2Id}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ completed: false });
    expect(zeroCompletedRes.status).toBe(200);
    expect(zeroCompletedRes.body.data.task.status).toBe('Pending');
    expect(zeroCompletedRes.body.data.task.subtaskProgress.percentage).toBe(0);

    // Verify stats reflect synchronized status
    const statsRes = await agent.get('/api/tasks/stats');
    expect(statsRes.body.data.summary.pendingTasks).toBe(1);
    expect(statsRes.body.data.summary.completedTasks).toBe(0);

    // Task WITHOUT subtasks retains manual status control
    const manualTaskRes = await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Standalone manual task', status: 'Pending' });
    const manualId = manualTaskRes.body.data.task._id;

    const manualPatch = await agent
      .patch(`/api/tasks/${manualId}/status`)
      .set('X-CSRF-Token', csrfToken)
      .send({ status: 'Completed' });
    expect(manualPatch.status).toBe(200);
    expect(manualPatch.body.data.task.status).toBe('Completed');

    // Delete task
    const delRes = await agent
      .delete(`/api/tasks/${taskId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(delRes.status).toBe(200);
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

    const catsRes = await agent.get('/api/categories');
    const workCat = catsRes.body.data.categories.find((c) => c.name === 'Work');
    const workId = workCat._id;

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

    // Filter by category
    const catFilterRes = await agent.get(`/api/tasks?category=${workId}`);
    expect(catFilterRes.status).toBe(200);
    expect(catFilterRes.body.data.tasks).toHaveLength(2);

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
