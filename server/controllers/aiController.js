const { Task } = require('../models/Task');
const Category = require('../models/Category');
const Conversation = require('../models/Conversation');
const aiService = require('../services/aiService');
const { escapeRegex } = require('../utils/sanitize');

const getStatus = (_req, res) => {
  return res.status(200).json({
    success: true,
    data: aiService.getAiStatus(),
  });
};

const generateDescription = async (req, res, next) => {
  try {
    const { title, context, category } = req.body;
    const result = await aiService.generateTaskDescription({ title, context, category });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

const breakdownTask = async (req, res, next) => {
  try {
    const { title, description } = req.body;
    const result = await aiService.breakdownTask({ title, description });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

const formatDateShort = (date) => {
  if (!date) return '';
  return new Date(date).toISOString().split('T')[0];
};

const buildUserTaskSnapshot = async (userId) => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const nextWeek = new Date(startOfToday.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [tasks, categories] = await Promise.all([
    Task.find({ user: userId })
      .populate('category', 'name')
      .select('title priority status deadline category createdAt')
      .sort({ deadline: 1, createdAt: -1 })
      .limit(100),
    Category.find({ user: userId }).select('name').sort({ name: 1 }),
  ]);

  let completedTasks = 0;
  let pendingTasks = 0;
  let inProgressTasks = 0;

  const overdueList = [];
  const upcomingList = [];
  const activeHighPriority = [];
  const activeTasks = [];

  for (const task of tasks) {
    if (task.status === 'Completed') completedTasks += 1;
    else if (task.status === 'In Progress') inProgressTasks += 1;
    else pendingTasks += 1;

    if (task.status !== 'Completed') {
      const isOverdue = Boolean(task.deadline && task.deadline < startOfToday);
      const deadlineDate = formatDateShort(task.deadline);

      if (activeTasks.length < 20) {
        activeTasks.push({
          title: task.title,
          priority: task.priority,
          status: task.status,
          category: task.category?.name || 'Uncategorized',
          deadlineDate,
          isOverdue,
        });
      }

      if (task.priority === 'High') {
        activeHighPriority.push({
          title: task.title,
          status: task.status,
          deadlineDate,
        });
      }
      if (task.deadline) {
        if (isOverdue) {
          overdueList.push({
            title: task.title,
            priority: task.priority,
            deadlineDate,
          });
        } else if (task.deadline <= nextWeek) {
          upcomingList.push({
            title: task.title,
            priority: task.priority,
            deadlineDate,
          });
        }
      }
    }
  }

  const totalTasks = tasks.length;
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    summary: {
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      overdueTasks: overdueList.length,
      completionPercentage,
    },
    overdueList: overdueList.slice(0, 8),
    upcomingList: upcomingList.slice(0, 8),
    activeHighPriority: activeHighPriority.slice(0, 8),
    activeTasks,
    categories: categories.map((c) => c.name),
  };
};

const getProductivitySuggestions = async (req, res, next) => {
  try {
    const taskSnapshot = await buildUserTaskSnapshot(req.user._id);

    const result = await aiService.generateProductivitySuggestions({
      taskSnapshot,
      focus: req.body?.focus || '',
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

const summarizeConversation = (conv) => {
  const msgs = conv.messages || [];
  const lastMsg = msgs[msgs.length - 1];
  return {
    _id: conv._id,
    title: conv.title,
    messageCount: msgs.length,
    lastMessagePreview: lastMsg ? lastMsg.content.slice(0, 90) : '',
    lastMessageAt: conv.lastMessageAt,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
  };
};

const deriveConversationTitle = (text = '') => {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return 'New Chat';
  return clean.length > 52 ? `${clean.slice(0, 52)}...` : clean;
};

const listConversations = async (req, res, next) => {
  try {
    const { search } = req.query;
    const query = { user: req.user._id };

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$or = [{ title: regex }, { 'messages.content': regex }];
    }

    const conversations = await Conversation.find(query)
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      data: {
        conversations: conversations.map(summarizeConversation),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const createConversation = async (req, res, next) => {
  try {
    const title = req.body?.title?.trim() || 'New Chat';
    const conversation = await Conversation.create({
      user: req.user._id,
      title,
      messages: [],
      lastMessageAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: 'Conversation created',
      data: {
        conversation: conversation.toJSON(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        conversation: conversation.toJSON(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const renameConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: { title: req.body.title.trim() } },
      { new: true, runValidators: true }
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Conversation renamed',
      data: {
        conversation: summarizeConversation(conversation),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const deleteConversation = async (req, res, next) => {
  try {
    const deleted = await Conversation.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Conversation deleted',
    });
  } catch (error) {
    return next(error);
  }
};

const clearConversations = async (req, res, next) => {
  try {
    await Conversation.deleteMany({ user: req.user._id });

    return res.status(200).json({
      success: true,
      message: 'Conversation history cleared',
    });
  } catch (error) {
    return next(error);
  }
};

const chatWithAssistant = async (req, res, next) => {
  const wantsStream = req.query.stream === 'true' || req.body.stream === true;
  let sseStarted = false;

  const sendSseEvent = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const { conversationId, message, regenerate = false } = req.body;
    let conversation = null;
    let userPrompt = typeof message === 'string' ? message.trim() : '';

    if (conversationId) {
      conversation = await Conversation.findOne({
        _id: conversationId,
        user: req.user._id,
      });
      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversation not found',
        });
      }
    }

    if (regenerate) {
      if (!conversation || conversation.messages.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No existing message to regenerate',
        });
      }

      // Remove trailing assistant response if present, then re-run last user prompt
      if (conversation.messages[conversation.messages.length - 1].role === 'assistant') {
        conversation.messages.pop();
      }
      const lastUserMsg = [...conversation.messages].reverse().find((m) => m.role === 'user');
      if (!lastUserMsg) {
        return res.status(400).json({
          success: false,
          message: 'No user prompt found to regenerate',
        });
      }
      userPrompt = lastUserMsg.content;
    } else {
      if (!conversation) {
        conversation = new Conversation({
          user: req.user._id,
          title: deriveConversationTitle(userPrompt),
          messages: [],
        });
      } else if (conversation.messages.length === 0 && conversation.title === 'New Chat') {
        conversation.title = deriveConversationTitle(userPrompt);
      }

      conversation.messages.push({
        role: 'user',
        content: userPrompt,
      });
    }

    const historyForModel = conversation.messages.slice(0, -1).slice(-10);
    const taskSnapshot = await buildUserTaskSnapshot(req.user._id);

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      sseStarted = true;
      sendSseEvent({
        type: 'meta',
        conversationId: conversation._id.toString(),
        title: conversation.title,
      });
    }

    const aiReply = await aiService.generateChatReply({
      message: userPrompt,
      history: historyForModel,
      taskContext: taskSnapshot,
      onDelta: wantsStream ? (delta) => sendSseEvent({ type: 'delta', content: delta }) : undefined,
    });

    conversation.messages.push({
      role: 'assistant',
      content: aiReply.content,
      suggestedTasks: aiReply.suggestedTasks || [],
      meta: aiReply.meta,
    });
    conversation.lastMessageAt = new Date();

    await conversation.save();

    const savedConversation = conversation.toJSON();
    const assistantMessage = savedConversation.messages[savedConversation.messages.length - 1];

    if (wantsStream) {
      sendSseEvent({
        type: 'done',
        data: {
          conversation: savedConversation,
          assistantMessage,
          meta: aiReply.meta,
        },
      });
      return res.end();
    }

    return res.status(200).json({
      success: true,
      data: {
        conversation: savedConversation,
        assistantMessage,
        meta: aiReply.meta,
      },
    });
  } catch (error) {
    if (sseStarted) {
      sendSseEvent({
        type: 'error',
        message: error.message || 'AI chat failed. Please try again.',
      });
      return res.end();
    }
    return next(error);
  }
};

module.exports = {
  getStatus,
  generateDescription,
  breakdownTask,
  getProductivitySuggestions,
  listConversations,
  createConversation,
  getConversation,
  renameConversation,
  deleteConversation,
  clearConversations,
  chatWithAssistant,
};
