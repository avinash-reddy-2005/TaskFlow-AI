const Groq = require('groq-sdk');
const config = require('../config/env');
const AppError = require('../utils/AppError');

const AI_TIMEOUT_MS = 15000;

const isMockModeActive = () => {
  if (config.aiMode === 'mock') return true;
  if (config.aiMode === 'real') return false;
  return !config.groqApiKey || !config.groqApiKey.trim();
};

const getAiStatus = () => {
  const mock = isMockModeActive();
  return {
    mode: mock ? 'mock' : 'groq',
    isMock: mock,
    model: mock ? 'deterministic-mock-v1' : config.groqModel,
    provider: mock ? 'Mock AI Fallback' : 'Groq Cloud API',
  };
};

const createGroqClient = () => {
  if (!config.groqApiKey || !config.groqApiKey.trim()) {
    throw new AppError('GROQ_API_KEY is not configured on the server', 503);
  }
  return new Groq({
    apiKey: config.groqApiKey,
    timeout: AI_TIMEOUT_MS,
    maxRetries: 1,
  });
};

const parseJsonContent = (rawText) => {
  if (!rawText || typeof rawText !== 'string') {
    throw new AppError('AI service returned an empty response', 502);
  }

  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch (_err) {
    throw new AppError('AI service returned malformed JSON', 502);
  }
};

const callGroqJson = async ({ systemPrompt, userPrompt, temperature = 0.35 }) => {
  const client = createGroqClient();

  try {
    const completion = await client.chat.completions.create({
      model: config.groqModel,
      temperature,
      max_tokens: 900,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    });

    const content = completion?.choices?.[0]?.message?.content;
    return parseJsonContent(content);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    const status = error?.status || error?.statusCode;
    if (status === 429) {
      throw new AppError('Groq AI rate limit exceeded. Please try again shortly.', 429);
    }
    if (status === 401 || status === 403) {
      throw new AppError('Groq AI authentication failed. Check server API configuration.', 502);
    }
    if (error?.name === 'AbortError' || /timeout/i.test(error?.message || '')) {
      throw new AppError('Groq AI request timed out. Please try again.', 504);
    }

    throw new AppError('Unable to reach Groq AI service right now. Please try again.', 502);
  }
};

const mockGenerateDescription = ({ title, context, category }) => {
  const cleanTitle = title.trim();
  const categoryLabel = category ? ` within the "${category}" category` : '';
  const contextNote = context?.trim() ? ` Key context: ${context.trim()}.` : '';

  return {
    description: `Execute "${cleanTitle}"${categoryLabel} with clear milestones, structured verification, and timely completion.${contextNote}`,
    objective: `Complete "${cleanTitle}" thoroughly while meeting quality and timeline expectations.`,
    expectedOutcome: `A verified, ready-to-use deliverable for "${cleanTitle}" with all requirements checked off.`,
  };
};

const mockBreakdownTask = ({ title, description }) => {
  const cleanTitle = title.trim();
  const hasDesc = Boolean(description && description.trim());
  return {
    subtasks: [
      {
        order: 1,
        title: `Define scope and requirements for ${cleanTitle}`,
        action: hasDesc
          ? 'Review the existing task description and list concrete acceptance criteria.'
          : 'Clarify deliverables, constraints, and deadline expectations.',
      },
      {
        order: 2,
        title: 'Gather resources and dependencies',
        action: 'Collect necessary files, references, tools, or inputs before starting execution.',
      },
      {
        order: 3,
        title: `Create initial draft or implementation for ${cleanTitle}`,
        action: 'Build the core deliverable in focused time-boxed sessions.',
      },
      {
        order: 4,
        title: 'Review and refine quality',
        action: 'Check work against requirements, resolve edge cases, and polish details.',
      },
      {
        order: 5,
        title: 'Finalize and mark deliverables complete',
        action: 'Verify everything is tested, documented, and ready to close out.',
      },
    ],
  };
};

const mockProductivitySuggestions = (taskSnapshot) => {
  const { summary, overdueList, upcomingList, activeHighPriority } = taskSnapshot;

  if (summary.totalTasks === 0) {
    return {
      suggestedPriorities: ['Create your first 2–3 core tasks with realistic deadlines.'],
      overdueRecommendations: ['You have no overdue tasks — great clean slate to start with.'],
      upcomingReminders: ['Add due dates to important tasks so upcoming deadlines appear here.'],
      productivityTips: [
        'Group related tasks into color-coded categories for faster focus switching.',
        'Use the AI Breakdown tool on large tasks to split them into 15–30 minute subtasks.',
      ],
      nextActions: ['Click "New Task" to add your top priority for today.'],
    };
  }

  const suggestedPriorities =
    activeHighPriority.length > 0
      ? activeHighPriority.slice(0, 3).map((t) => `Focus on High-priority task: "${t.title}" (${t.status}).`)
      : ['Identify one pending task to elevate to High priority for today’s main focus block.'];

  const overdueRecommendations =
    overdueList.length > 0
      ? overdueList.slice(0, 3).map(
          (t) => `Reschedule or tackle overdue task "${t.title}" (was due ${t.deadlineDate}).`
        )
      : ['Zero overdue tasks right now — keep maintaining buffer time before deadlines.'];

  const upcomingReminders =
    upcomingList.length > 0
      ? upcomingList.slice(0, 3).map(
          (t) => `Upcoming deadline (${t.deadlineDate}): "${t.title}" [${t.priority} priority].`
        )
      : ['No immediate deadlines in the next 7 days.'];

  const productivityTips = [
    `Your current completion rate is ${summary.completionPercentage}% (${summary.completedTasks}/${summary.totalTasks} tasks completed).`,
    summary.inProgressTasks > 3
      ? `You have ${summary.inProgressTasks} tasks In Progress — try finishing 1–2 before starting new work.`
      : 'Keep work-in-progress focused on 1–3 tasks at a time to finish faster.',
  ];

  const nextActions = [];
  if (overdueList[0]) {
    nextActions.push(`Resolve or update the deadline for "${overdueList[0].title}".`);
  }
  if (activeHighPriority[0]) {
    nextActions.push(`Dedicate a 25-minute focus session to "${activeHighPriority[0].title}".`);
  }
  if (upcomingList[0]) {
    nextActions.push(`Prepare subtasks for "${upcomingList[0].title}" ahead of ${upcomingList[0].deadlineDate}.`);
  }
  if (nextActions.length === 0) {
    nextActions.push('Review pending tasks and schedule the next milestone.');
  }

  return {
    suggestedPriorities,
    overdueRecommendations,
    upcomingReminders,
    productivityTips,
    nextActions,
  };
};

const generateTaskDescription = async ({ title, context = '', category = '' }) => {
  const status = getAiStatus();

  if (status.isMock) {
    return {
      ...mockGenerateDescription({ title, context, category }),
      meta: status,
    };
  }

  const systemPrompt = [
    'You are a concise productivity assistant.',
    'Respond ONLY with a valid JSON object matching this exact schema:',
    '{ "description": "string (2-3 clear sentences)", "objective": "string (1 concise sentence)", "expectedOutcome": "string (1 concise sentence)" }',
    'Do not include markdown or extra keys.',
  ].join(' ');

  const userPrompt = JSON.stringify({
    taskTitle: title.trim(),
    category: category ? category.trim() : 'General',
    additionalContext: context ? context.trim() : 'None provided',
  });

  const parsed = await callGroqJson({ systemPrompt, userPrompt, temperature: 0.4 });

  if (
    typeof parsed.description !== 'string' ||
    !parsed.description.trim() ||
    typeof parsed.objective !== 'string' ||
    !parsed.objective.trim() ||
    typeof parsed.expectedOutcome !== 'string' ||
    !parsed.expectedOutcome.trim()
  ) {
    throw new AppError('Groq AI returned an invalid description structure', 502);
  }

  return {
    description: parsed.description.trim(),
    objective: parsed.objective.trim(),
    expectedOutcome: parsed.expectedOutcome.trim(),
    meta: status,
  };
};

const breakdownTask = async ({ title, description = '' }) => {
  const status = getAiStatus();

  if (status.isMock) {
    return {
      ...mockBreakdownTask({ title, description }),
      meta: status,
    };
  }

  const systemPrompt = [
    'You are a senior project planner.',
    'Break the given task into 4 to 7 practical, logically ordered subtasks.',
    'Respond ONLY with a valid JSON object matching this exact schema:',
    '{ "subtasks": [ { "order": 1, "title": "short actionable title", "action": "concise practical guidance" } ] }',
    'Do not include markdown or extra commentary.',
  ].join(' ');

  const userPrompt = JSON.stringify({
    taskTitle: title.trim(),
    taskDescription: description ? description.trim() : 'No description provided',
  });

  const parsed = await callGroqJson({ systemPrompt, userPrompt, temperature: 0.3 });

  if (!Array.isArray(parsed.subtasks) || parsed.subtasks.length === 0) {
    throw new AppError('Groq AI returned an invalid subtasks list', 502);
  }

  const normalizedSubtasks = parsed.subtasks
    .filter((item) => item && typeof item.title === 'string' && item.title.trim())
    .slice(0, 10)
    .map((item, idx) => ({
      order: typeof item.order === 'number' ? item.order : idx + 1,
      title: item.title.trim().slice(0, 200),
      action: typeof item.action === 'string' ? item.action.trim().slice(0, 300) : '',
    }));

  if (normalizedSubtasks.length === 0) {
    throw new AppError('Groq AI did not produce any valid subtasks', 502);
  }

  return {
    subtasks: normalizedSubtasks,
    meta: status,
  };
};

const ensureStringArray = (val, fallback = []) => {
  if (!Array.isArray(val)) return fallback;
  return val
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim())
    .slice(0, 5);
};

const generateProductivitySuggestions = async ({ taskSnapshot, focus = '' }) => {
  const status = getAiStatus();

  if (status.isMock) {
    return {
      ...mockProductivitySuggestions(taskSnapshot),
      meta: status,
    };
  }

  const systemPrompt = [
    'You are a practical productivity coach.',
    'Analyze ONLY the provided real user task statistics and task summaries.',
    'Do NOT invent tasks, dates, or numbers that are not in the input.',
    'Respond ONLY with a valid JSON object matching this exact schema:',
    '{ "suggestedPriorities": ["string"], "overdueRecommendations": ["string"], "upcomingReminders": ["string"], "productivityTips": ["string"], "nextActions": ["string"] }',
    'Provide 1 to 3 concise, actionable bullet strings per array.',
  ].join(' ');

  const userPrompt = JSON.stringify({
    focusArea: focus ? focus.trim() : 'General productivity',
    summary: taskSnapshot.summary,
    overdueTasks: taskSnapshot.overdueList,
    upcomingDeadlines: taskSnapshot.upcomingList,
    activeHighPriorityTasks: taskSnapshot.activeHighPriority,
  });

  const parsed = await callGroqJson({ systemPrompt, userPrompt, temperature: 0.35 });

  const result = {
    suggestedPriorities: ensureStringArray(parsed.suggestedPriorities),
    overdueRecommendations: ensureStringArray(parsed.overdueRecommendations),
    upcomingReminders: ensureStringArray(parsed.upcomingReminders),
    productivityTips: ensureStringArray(parsed.productivityTips),
    nextActions: ensureStringArray(parsed.nextActions),
  };

  const totalItems =
    result.suggestedPriorities.length +
    result.overdueRecommendations.length +
    result.upcomingReminders.length +
    result.productivityTips.length +
    result.nextActions.length;

  if (totalItems === 0) {
    throw new AppError('Groq AI returned empty productivity suggestions', 502);
  }

  return {
    ...result,
    meta: status,
  };
};

const VALID_PRIORITIES = new Set(['Low', 'Medium', 'High']);

const normalizeSuggestedTasks = (rawList) => {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((item) => item && typeof item.title === 'string' && item.title.trim())
    .slice(0, 6)
    .map((item) => ({
      title: item.title.trim().slice(0, 160),
      description:
        typeof item.description === 'string' ? item.description.trim().slice(0, 1000) : '',
      priority: VALID_PRIORITIES.has(item.priority) ? item.priority : 'Medium',
      categoryName:
        typeof item.categoryName === 'string' ? item.categoryName.trim().slice(0, 50) : '',
      subtasks: Array.isArray(item.subtasks)
        ? item.subtasks
            .map((sub) =>
              typeof sub === 'string'
                ? sub.trim()
                : typeof sub?.title === 'string'
                  ? sub.title.trim()
                  : ''
            )
            .filter(Boolean)
            .slice(0, 10)
            .map((title) => ({ title: title.slice(0, 200) }))
        : [],
    }));
};

const extractTaskSuggestions = (rawText = '') => {
  const blockRegex = /```task-suggestions\s*([\s\S]*?)```/i;
  const match = rawText.match(blockRegex);
  if (!match) {
    return {
      content: rawText.trim(),
      suggestedTasks: [],
    };
  }

  let suggestedTasks = [];
  try {
    const parsed = JSON.parse(match[1].trim());
    suggestedTasks = normalizeSuggestedTasks(
      Array.isArray(parsed) ? parsed : parsed?.tasks || []
    );
  } catch (_err) {
    suggestedTasks = [];
  }

  const cleanContent = rawText.replace(blockRegex, '').trim();
  return {
    content: cleanContent,
    suggestedTasks,
  };
};

const mockGenerateChatReply = ({ message, taskContext }) => {
  const lower = message.toLowerCase();
  const { summary, activeTasks = [], categories = [] } = taskContext || {};

  if (/\b(summar|stats|progress|productivity|status|overview)\b/.test(lower)) {
    const lines = [
      `### Productivity Summary`,
      `- **Total Tasks:** ${summary?.totalTasks ?? 0}`,
      `- **Completed:** ${summary?.completedTasks ?? 0} (${summary?.completionPercentage ?? 0}%)`,
      `- **In Progress:** ${summary?.inProgressTasks ?? 0}`,
      `- **Pending:** ${summary?.pendingTasks ?? 0}`,
      `- **Overdue:** ${summary?.overdueTasks ?? 0}`,
    ];
    if (activeTasks.length > 0) {
      lines.push('', '#### Active Focus Items');
      activeTasks.slice(0, 4).forEach((t) => {
        lines.push(`- **${t.title}** — \`${t.priority}\` priority (${t.status})`);
      });
    } else {
      lines.push('', 'You currently have no active tasks. Create a task or ask me to plan one for you!');
    }
    return {
      content: lines.join('\n'),
      suggestedTasks: [],
    };
  }

  if (/\b(priorit|today|work on|focus|overdue)\b/.test(lower)) {
    const highTasks = activeTasks.filter((t) => t.priority === 'High');
    const overdueTasks = activeTasks.filter((t) => t.isOverdue);
    const lines = ['### Recommended Focus Plan'];

    if (overdueTasks.length > 0) {
      lines.push('', '**1. Clear Overdue Deadlines First:**');
      overdueTasks.slice(0, 3).forEach((t) => {
        lines.push(`- **${t.title}** (was due ${t.deadlineDate})`);
      });
    }

    if (highTasks.length > 0) {
      lines.push('', '**2. High-Priority Tasks:**');
      highTasks.slice(0, 3).forEach((t) => {
        lines.push(`- **${t.title}** — *${t.status}*`);
      });
    }

    if (overdueTasks.length === 0 && highTasks.length === 0) {
      if (activeTasks.length > 0) {
        lines.push('', 'Your queue is under control. Start with:', `- **${activeTasks[0].title}** (${activeTasks[0].status})`);
      } else {
        lines.push('', 'You have no pending tasks right now! Ask me to create a new task plan whenever you are ready.');
      }
    }

    return {
      content: lines.join('\n'),
      suggestedTasks: [],
    };
  }

  if (/\b(create|add|plan|break\s*down|prepare|interview|project|roadmap|steps)\b/.test(lower)) {
    const cleanedSubject = message
      .replace(/^(please\s+)?(create|add|make|plan|break\s*down)\s+(a\s+)?(task\s+(for|to)\s+)?/i, '')
      .trim();
    const subjectTitle = cleanedSubject
      ? cleanedSubject.charAt(0).toUpperCase() + cleanedSubject.slice(1, 70)
      : 'Actionable Project Plan';

    const preferredCategory =
      categories.find((c) => lower.includes(c.toLowerCase())) ||
      (lower.includes('interview') ? 'Learning' : categories[0] || 'Work');

    const suggestedTasks = [
      {
        title: subjectTitle,
        description: `Structured plan created from your request: "${message.trim()}"`,
        priority: 'High',
        categoryName: preferredCategory,
        subtasks: [
          { title: 'Define scope, milestones, and target deadline' },
          { title: 'Gather required resources and reference materials' },
          { title: 'Execute core deliverable in focused work blocks' },
          { title: 'Review output, test edge cases, and finalize' },
        ],
      },
    ];

    const content = [
      `Here is a suggested task plan for **${subjectTitle}**:`,
      '',
      '1. Define scope, milestones, and target deadline',
      '2. Gather required resources and reference materials',
      '3. Execute core deliverable in focused work blocks',
      '4. Review output, test edge cases, and finalize',
      '',
      'Review the suggested task card below and click **Add to Tasks** to save it.',
    ].join('\n');

    return { content, suggestedTasks };
  }

  return {
    content: [
      `I am ready to help you manage your **${summary?.totalTasks ?? 0} task(s)** (${summary?.completionPercentage ?? 0}% completed).`,
      '',
      'You can ask me to:',
      '- **Summarize** your current productivity and overdue work',
      '- **Prioritize** what to work on today',
      '- **Create or break down** a project into actionable tasks and subtasks',
    ].join('\n'),
    suggestedTasks: [],
  };
};

const handleGroqError = (error) => {
  if (error instanceof AppError) {
    return error;
  }
  const status = error?.status || error?.statusCode;
  if (status === 429) {
    return new AppError('Groq AI rate limit exceeded. Please try again shortly.', 429);
  }
  if (status === 401 || status === 403) {
    return new AppError('Groq AI authentication failed. Check server API configuration.', 502);
  }
  if (error?.name === 'AbortError' || /timeout/i.test(error?.message || '')) {
    return new AppError('Groq AI request timed out. Please try again.', 504);
  }
  return new AppError('Unable to reach Groq AI service right now. Please try again.', 502);
};

const generateChatReply = async ({ message, history = [], taskContext, onDelta }) => {
  const status = getAiStatus();

  if (status.isMock) {
    const mockReply = mockGenerateChatReply({ message, taskContext });
    if (typeof onDelta === 'function') {
      const tokens = mockReply.content.split(/(\s+)/);
      for (const chunk of tokens) {
        if (chunk) onDelta(chunk);
      }
    }
    return {
      ...mockReply,
      meta: status,
    };
  }

  const client = createGroqClient();

  const systemPrompt = [
    'You are TaskFlow AI, a concise, practical productivity and software assistant.',
    'Use Markdown formatting (headings, bullet lists, bold text, and fenced code blocks with language identifiers when sharing code).',
    'When answering questions about the user’s workload, base your answer strictly on the provided REAL user task context. Do not invent tasks or numbers.',
    'If and ONLY if the user asks to create a task, plan a project, or break work down into new tasks, append a JSON block at the VERY END of your response in this exact format:',
    '```task-suggestions',
    '[{"title":"Short task title","description":"Clear description","priority":"Low|Medium|High","categoryName":"Optional matching category","subtasks":["Step 1","Step 2"]}]',
    '```',
    'Never claim you have already saved tasks to the database; tell the user they can review and add the suggested tasks below.',
    '',
    `Current User Task Context: ${JSON.stringify(taskContext || {})}`,
  ].join('\n');

  // Trim unnecessary history: keep at most the last 10 messages
  const trimmedHistory = (Array.isArray(history) ? history : [])
    .slice(-10)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 3000),
    }));

  const messages = [
    { role: 'system', content: systemPrompt },
    ...trimmedHistory,
    { role: 'user', content: message.trim() },
  ];

  try {
    if (typeof onDelta === 'function') {
      const stream = await client.chat.completions.create({
        model: config.groqModel,
        temperature: 0.4,
        max_tokens: 1400,
        stream: true,
        messages,
      });

      let fullText = '';
      let emittedLength = 0;
      const marker = '```task-suggestions';

      for await (const chunk of stream) {
        const delta = chunk?.choices?.[0]?.delta?.content || '';
        if (!delta) continue;
        fullText += delta;

        const markerIndex = fullText.toLowerCase().indexOf(marker);
        if (markerIndex !== -1) {
          if (emittedLength < markerIndex) {
            onDelta(fullText.slice(emittedLength, markerIndex));
            emittedLength = markerIndex;
          }
          continue;
        }

        // Hold back a tiny tail if it might be the prefix of ```task-suggestions
        const safeEnd = Math.max(emittedLength, fullText.length - marker.length);
        if (safeEnd > emittedLength) {
          onDelta(fullText.slice(emittedLength, safeEnd));
          emittedLength = safeEnd;
        }
      }

      const markerIndex = fullText.toLowerCase().indexOf(marker);
      const finalVisibleEnd = markerIndex !== -1 ? markerIndex : fullText.length;
      if (finalVisibleEnd > emittedLength) {
        onDelta(fullText.slice(emittedLength, finalVisibleEnd));
      }

      const extracted = extractTaskSuggestions(fullText);
      if (!extracted.content && extracted.suggestedTasks.length === 0) {
        throw new AppError('Groq AI returned an empty chat response', 502);
      }

      return {
        ...extracted,
        meta: status,
      };
    }

    const completion = await client.chat.completions.create({
      model: config.groqModel,
      temperature: 0.4,
      max_tokens: 1400,
      messages,
    });

    const rawContent = completion?.choices?.[0]?.message?.content;
    if (!rawContent || !rawContent.trim()) {
      throw new AppError('Groq AI returned an empty chat response', 502);
    }

    const extracted = extractTaskSuggestions(rawContent);
    return {
      ...extracted,
      meta: status,
    };
  } catch (error) {
    throw handleGroqError(error);
  }
};

module.exports = {
  getAiStatus,
  isMockModeActive,
  generateTaskDescription,
  breakdownTask,
  generateProductivitySuggestions,
  generateChatReply,
};
