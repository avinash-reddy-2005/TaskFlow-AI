const { Task } = require('../models/Task');
const aiService = require('../services/aiService');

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

const getProductivitySuggestions = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nextWeek = new Date(startOfToday.getTime() + 7 * 24 * 60 * 60 * 1000);

    const tasks = await Task.find({ user: userId })
      .select('title priority status deadline createdAt')
      .sort({ deadline: 1, createdAt: -1 })
      .limit(100);

    let completedTasks = 0;
    let pendingTasks = 0;
    let inProgressTasks = 0;

    const overdueList = [];
    const upcomingList = [];
    const activeHighPriority = [];

    for (const task of tasks) {
      if (task.status === 'Completed') completedTasks += 1;
      else if (task.status === 'In Progress') inProgressTasks += 1;
      else pendingTasks += 1;

      if (task.status !== 'Completed') {
        if (task.priority === 'High') {
          activeHighPriority.push({
            title: task.title,
            status: task.status,
            deadlineDate: formatDateShort(task.deadline),
          });
        }
        if (task.deadline) {
          if (task.deadline < startOfToday) {
            overdueList.push({
              title: task.title,
              priority: task.priority,
              deadlineDate: formatDateShort(task.deadline),
            });
          } else if (task.deadline <= nextWeek) {
            upcomingList.push({
              title: task.title,
              priority: task.priority,
              deadlineDate: formatDateShort(task.deadline),
            });
          }
        }
      }
    }

    const totalTasks = tasks.length;
    const completionPercentage =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const taskSnapshot = {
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
    };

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

module.exports = {
  getStatus,
  generateDescription,
  breakdownTask,
  getProductivitySuggestions,
};
