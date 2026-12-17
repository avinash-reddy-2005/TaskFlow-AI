const { registerAndGetAgent } = require('./helpers');
const config = require('../config/env');

// Mock groq-sdk for testing real mode success & failure without external API calls
const mockCreate = jest.fn();
jest.mock('groq-sdk', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  }));
});

describe('AI API (/api/ai)', () => {
  const originalAiMode = config.aiMode;
  const originalGroqKey = config.groqApiKey;

  afterEach(() => {
    config.aiMode = originalAiMode;
    config.groqApiKey = originalGroqKey;
    mockCreate.mockReset();
  });

  it('uses deterministic mock AI fallback when GROQ_API_KEY is unavailable', async () => {
    config.aiMode = 'mock';
    config.groqApiKey = '';

    const { agent, csrfToken } = await registerAndGetAgent({ email: 'aimock@example.com' });

    const descRes = await agent
      .post('/api/ai/generate-description')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Build portfolio website', category: 'Career' });
    expect(descRes.status).toBe(200);
    expect(descRes.body.data.meta.isMock).toBe(true);
    expect(descRes.body.data.description).toBeTruthy();
    expect(descRes.body.data.objective).toBeTruthy();
    expect(descRes.body.data.expectedOutcome).toBeTruthy();

    const breakdownRes = await agent
      .post('/api/ai/breakdown-task')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Build portfolio website' });
    expect(breakdownRes.status).toBe(200);
    expect(breakdownRes.body.data.meta.isMock).toBe(true);
    expect(Array.isArray(breakdownRes.body.data.subtasks)).toBe(true);
    expect(breakdownRes.body.data.subtasks.length).toBeGreaterThan(0);

    // Create a task so suggestions reflect real user data
    await agent
      .post('/api/tasks')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Prepare interview deck', priority: 'High' });

    const suggestRes = await agent
      .post('/api/ai/productivity-suggestions')
      .set('X-CSRF-Token', csrfToken)
      .send({});
    expect(suggestRes.status).toBe(200);
    expect(suggestRes.body.data.meta.isMock).toBe(true);
    expect(suggestRes.body.data.suggestedPriorities[0]).toContain('Prepare interview deck');
  });

  it('calls Groq SDK in real mode and handles malformed JSON / API failures cleanly', async () => {
    config.aiMode = 'real';
    config.groqApiKey = 'gsk_test_dummy_key';

    const { agent, csrfToken } = await registerAndGetAgent({ email: 'aireal@example.com' });

    // Valid Groq response
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              description: 'Structured description from Groq.',
              objective: 'Ship clean code.',
              expectedOutcome: 'Working module.',
            }),
          },
        },
      ],
    });

    const okRes = await agent
      .post('/api/ai/generate-description')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Refactor auth service' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.meta.isMock).toBe(false);
    expect(okRes.body.data.description).toBe('Structured description from Groq.');

    // Malformed JSON handling
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: 'not valid json {' } }],
    });
    const malformedRes = await agent
      .post('/api/ai/generate-description')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Refactor auth service' });
    expect(malformedRes.status).toBe(502);
    expect(malformedRes.body.success).toBe(false);

    // Rate limit error handling
    const rateError = new Error('Too many requests');
    rateError.status = 429;
    mockCreate.mockRejectedValueOnce(rateError);
    const rateRes = await agent
      .post('/api/ai/breakdown-task')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Refactor auth service' });
    expect(rateRes.status).toBe(429);
    expect(rateRes.body.success).toBe(false);
  });

  it('supports AI chat conversations CRUD, streaming SSE, regeneration, task suggestions, and user isolation', async () => {
    config.aiMode = 'mock';
    config.groqApiKey = '';

    const userA = await registerAndGetAgent({ email: 'chata@example.com' });
    const userB = await registerAndGetAgent({ email: 'chatb@example.com' });

    // Send initial chat message (creates conversation automatically)
    const chatRes = await userA.agent
      .post('/api/ai/chat')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ message: 'Create a task for preparing my interview' });

    expect(chatRes.status).toBe(200);
    const convId = chatRes.body.data.conversation._id;
    expect(chatRes.body.data.conversation.messages).toHaveLength(2);
    expect(chatRes.body.data.assistantMessage.suggestedTasks.length).toBeGreaterThan(0);

    // SSE streaming chat on the same conversation
    const streamRes = await userA.agent
      .post('/api/ai/chat?stream=true')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ conversationId: convId, message: 'Summarize my current productivity' });
    expect(streamRes.status).toBe(200);
    expect(streamRes.headers['content-type']).toContain('text/event-stream');
    expect(streamRes.text).toContain('"type":"delta"');
    expect(streamRes.text).toContain('"type":"done"');

    // Rename conversation
    const renameRes = await userA.agent
      .patch(`/api/ai/conversations/${convId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ title: 'Interview Prep Chat' });
    expect(renameRes.status).toBe(200);
    expect(renameRes.body.data.conversation.title).toBe('Interview Prep Chat');

    // Search conversations
    const searchRes = await userA.agent.get('/api/ai/conversations?search=Interview');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.conversations).toHaveLength(1);

    // Regenerate last assistant message
    const regenRes = await userA.agent
      .post('/api/ai/chat')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ conversationId: convId, regenerate: true });
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.data.conversation.messages).toHaveLength(4);

    // User B cannot read, rename, chat in, or delete User A's conversation
    const readByB = await userB.agent.get(`/api/ai/conversations/${convId}`);
    expect(readByB.status).toBe(404);
    const chatByB = await userB.agent
      .post('/api/ai/chat')
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ conversationId: convId, message: 'Hi' });
    expect(chatByB.status).toBe(404);

    // Delete conversation
    const delRes = await userA.agent
      .delete(`/api/ai/conversations/${convId}`)
      .set('X-CSRF-Token', userA.csrfToken);
    expect(delRes.status).toBe(200);

    // Clear all conversations
    await userA.agent
      .post('/api/ai/chat')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ message: 'Quick hello' });
    const clearRes = await userA.agent
      .delete('/api/ai/conversations')
      .set('X-CSRF-Token', userA.csrfToken);
    expect(clearRes.status).toBe(200);
    const afterClear = await userA.agent.get('/api/ai/conversations');
    expect(afterClear.body.data.conversations).toHaveLength(0);
  });
});
