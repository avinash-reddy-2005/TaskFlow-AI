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

module.exports = {
  getAiStatus,
  isMockModeActive,
  generateTaskDescription,
  breakdownTask,
  generateProductivitySuggestions,
};
