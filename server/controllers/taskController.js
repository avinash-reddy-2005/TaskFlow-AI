const mongoose = require('mongoose');
const { Task, PRIORITIES, STATUSES } = require('../models/Task');
const Category = require('../models/Category');
const { escapeRegex } = require('../utils/sanitize');

const validateOwnedCategory = async (categoryId, userId) => {
  if (!categoryId) return null;
  const cat = await Category.findOne({ _id: categoryId, user: userId });
  return cat;
};

const createTask = async (req, res, next) => {
  try {
    const { title, description, category, priority, status, deadline, subtasks } = req.body;

    let resolvedCategory = null;
    if (category) {
      const cat = await validateOwnedCategory(category, req.user._id);
      if (!cat) {
        return res.status(404).json({
          success: false,
          message: 'Selected category was not found',
        });
      }
      resolvedCategory = cat._id;
    }

    const sanitizedSubtasks = Array.isArray(subtasks)
      ? subtasks.map((s) => ({
          title: s.title.trim(),
          completed: Boolean(s.completed),
        }))
      : [];

    const task = await Task.create({
      title: title.trim(),
      description: description ? description.trim() : '',
      user: req.user._id,
      category: resolvedCategory,
      priority: priority || 'Medium',
      status: status || 'Pending',
      deadline: deadline ? new Date(deadline) : null,
      subtasks: sanitizedSubtasks,
    });

    await task.populate('category', 'name color');

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: { task: task.toJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

const getTasks = async (req, res, next) => {
  try {
    const {
      search,
      priority,
      status,
      category,
      deadline,
      sortBy = 'createdAt',
      order = 'desc',
      page = '1',
      limit = '10',
    } = req.query;

    const match = { user: req.user._id };

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      match.$or = [{ title: regex }, { description: regex }];
    }

    if (priority && PRIORITIES.includes(priority)) {
      match.priority = priority;
    }

    if (status && STATUSES.includes(status)) {
      match.status = status;
    }

    if (category) {
      if (category === 'unassigned') {
        match.category = null;
      } else if (mongoose.Types.ObjectId.isValid(category)) {
        match.category = new mongoose.Types.ObjectId(category);
      } else {
        return res.status(400).json({
          success: false,
          message: 'Invalid category filter',
        });
      }
    }

    if (deadline) {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

      if (deadline === 'overdue') {
        match.deadline = { $ne: null, $lt: startOfToday };
        if (!match.status) {
          match.status = { $ne: 'Completed' };
        }
      } else if (deadline === 'today') {
        match.deadline = { $gte: startOfToday, $lte: endOfToday };
      } else if (deadline === 'upcoming') {
        const nextWeek = new Date(endOfToday.getTime() + 7 * 24 * 60 * 60 * 1000);
        match.deadline = { $gte: startOfToday, $lte: nextWeek };
      } else if (deadline === 'none') {
        match.deadline = null;
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;
    const sortDir = order === 'asc' ? 1 : -1;

    let tasks = [];
    let total = 0;

    if (sortBy === 'priority') {
      const pipeline = [
        { $match: match },
        {
          $addFields: {
            priorityWeight: {
              $switch: {
                branches: [
                  { case: { $eq: ['$priority', 'High'] }, then: 3 },
                  { case: { $eq: ['$priority', 'Medium'] }, then: 2 },
                  { case: { $eq: ['$priority', 'Low'] }, then: 1 },
                ],
                default: 0,
              },
            },
          },
        },
        { $sort: { priorityWeight: sortDir, createdAt: -1 } },
        {
          $facet: {
            items: [{ $skip: skip }, { $limit: limitNum }],
            meta: [{ $count: 'total' }],
          },
        },
      ];

      const [aggResult] = await Task.aggregate(pipeline);
      total = aggResult.meta[0]?.total || 0;
      const ids = aggResult.items.map((item) => item._id);
      const docs = await Task.find({ _id: { $in: ids } }).populate('category', 'name color');
      const docMap = new Map(docs.map((d) => [d._id.toString(), d.toJSON()]));
      tasks = ids.map((id) => docMap.get(id.toString())).filter(Boolean);
    } else if (sortBy === 'deadline') {
      const pipeline = [
        { $match: match },
        {
          $addFields: {
            hasDeadline: { $cond: [{ $eq: ['$deadline', null] }, 1, 0] },
          },
        },
        { $sort: { hasDeadline: 1, deadline: sortDir, createdAt: -1 } },
        {
          $facet: {
            items: [{ $skip: skip }, { $limit: limitNum }],
            meta: [{ $count: 'total' }],
          },
        },
      ];

      const [aggResult] = await Task.aggregate(pipeline);
      total = aggResult.meta[0]?.total || 0;
      const ids = aggResult.items.map((item) => item._id);
      const docs = await Task.find({ _id: { $in: ids } }).populate('category', 'name color');
      const docMap = new Map(docs.map((d) => [d._id.toString(), d.toJSON()]));
      tasks = ids.map((id) => docMap.get(id.toString())).filter(Boolean);
    } else {
      const allowedSortFields = new Set(['createdAt', 'updatedAt', 'title']);
      const field = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';

      const [docs, count] = await Promise.all([
        Task.find(match)
          .populate('category', 'name color')
          .sort({ [field]: sortDir, _id: sortDir })
          .skip(skip)
          .limit(limitNum),
        Task.countDocuments(match),
      ]);

      total = count;
      tasks = docs.map((d) => d.toJSON());
    }

    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    return res.status(200).json({
      success: true,
      data: {
        tasks,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getTaskById = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate('category', 'name color');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: { task: task.toJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    const { title, description, category, priority, status, deadline, subtasks } = req.body;

    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (priority !== undefined) task.priority = priority;
    if (status !== undefined) task.status = status;

    if (deadline !== undefined) {
      task.deadline = deadline ? new Date(deadline) : null;
    }

    if (category !== undefined) {
      if (!category) {
        task.category = null;
      } else {
        const cat = await validateOwnedCategory(category, req.user._id);
        if (!cat) {
          return res.status(404).json({
            success: false,
            message: 'Selected category was not found',
          });
        }
        task.category = cat._id;
      }
    }

    if (subtasks !== undefined) {
      task.subtasks = subtasks.map((s) => ({
        ...(s._id && mongoose.Types.ObjectId.isValid(s._id) ? { _id: s._id } : {}),
        title: s.title.trim(),
        completed: Boolean(s.completed),
      }));
    }

    await task.save();
    await task.populate('category', 'name color');

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: { task: task.toJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

const updateTaskStatus = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
      return res.status(400).json({
        success: false,
        message:
          'Task status is automatically synchronized with its subtasks. Update subtasks to change status.',
      });
    }

    task.status = req.body.status;
    await task.save();
    await task.populate('category', 'name color');

    return res.status(200).json({
      success: true,
      message: 'Task status updated',
      data: { task: task.toJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

const addSubtask = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    if (task.subtasks.length >= 50) {
      return res.status(400).json({
        success: false,
        message: 'A task cannot have more than 50 subtasks',
      });
    }

    task.subtasks.push({
      title: req.body.title.trim(),
      completed: Boolean(req.body.completed),
    });

    await task.save();
    await task.populate('category', 'name color');

    return res.status(201).json({
      success: true,
      message: 'Subtask added',
      data: { task: task.toJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

const updateSubtask = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    const subtask = task.subtasks.id(req.params.subtaskId);
    if (!subtask) {
      return res.status(404).json({
        success: false,
        message: 'Subtask not found',
      });
    }

    if (req.body.title !== undefined) {
      subtask.title = req.body.title.trim();
    }
    if (req.body.completed !== undefined) {
      subtask.completed = Boolean(req.body.completed);
    }

    await task.save();
    await task.populate('category', 'name color');

    return res.status(200).json({
      success: true,
      message: 'Subtask updated',
      data: { task: task.toJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

const deleteSubtask = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    const subtask = task.subtasks.id(req.params.subtaskId);
    if (!subtask) {
      return res.status(404).json({
        success: false,
        message: 'Subtask not found',
      });
    }

    subtask.deleteOne();
    await task.save();
    await task.populate('category', 'name color');

    return res.status(200).json({
      success: true,
      message: 'Subtask deleted',
      data: { task: task.toJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

const getTaskStats = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

    const [
      statusAgg,
      priorityAgg,
      categoryAgg,
      overdueTasks,
      weeklyCompletedAgg,
      weeklyCreatedAgg,
      upcomingDeadlinesDocs,
      recentTasksDocs,
    ] = await Promise.all([
      Task.aggregate([
        { $match: { user: userId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: { user: userId } },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: { user: userId } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'categoryInfo',
          },
        },
        {
          $project: {
            categoryId: '$_id',
            count: 1,
            name: {
              $ifNull: [{ $arrayElemAt: ['$categoryInfo.name', 0] }, 'Uncategorized'],
            },
            color: {
              $ifNull: [{ $arrayElemAt: ['$categoryInfo.color', 0] }, '#94a3b8'],
            },
          },
        },
        { $sort: { count: -1, name: 1 } },
      ]),
      Task.countDocuments({
        user: userId,
        status: { $ne: 'Completed' },
        deadline: { $ne: null, $lt: startOfToday },
      }),
      Task.aggregate([
        {
          $match: {
            user: userId,
            status: 'Completed',
            completedAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      Task.aggregate([
        {
          $match: {
            user: userId,
            createdAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      Task.find({
        user: userId,
        status: { $ne: 'Completed' },
        deadline: { $ne: null, $gte: startOfToday },
      })
        .populate('category', 'name color')
        .sort({ deadline: 1 })
        .limit(5),
      Task.find({ user: userId })
        .populate('category', 'name color')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const statusMap = new Map(statusAgg.map((s) => [s._id, s.count]));
    const pendingTasks = statusMap.get('Pending') || 0;
    const inProgressTasks = statusMap.get('In Progress') || 0;
    const completedTasks = statusMap.get('Completed') || 0;
    const totalTasks = pendingTasks + inProgressTasks + completedTasks;
    const completionPercentage =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const priorityMap = new Map(priorityAgg.map((p) => [p._id, p.count]));
    const byPriority = PRIORITIES.map((p) => ({
      priority: p,
      count: priorityMap.get(p) || 0,
    }));

    const byStatus = STATUSES.map((s) => ({
      status: s,
      count: statusMap.get(s) || 0,
    }));

    const completedDayMap = new Map(weeklyCompletedAgg.map((d) => [d._id, d.count]));
    const createdDayMap = new Map(weeklyCreatedAgg.map((d) => [d._id, d.count]));
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyCompletion = [];

    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date(startOfToday.getTime() - i * 24 * 60 * 60 * 1000);
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const key = `${yyyy}-${mm}-${dd}`;
      weeklyCompletion.push({
        date: key,
        label: dayNames[date.getDay()],
        completed: completedDayMap.get(key) || 0,
        created: createdDayMap.get(key) || 0,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalTasks,
          completedTasks,
          pendingTasks,
          inProgressTasks,
          overdueTasks,
          completionPercentage,
        },
        byStatus,
        byPriority,
        byCategory: categoryAgg,
        weeklyCompletion,
        upcomingDeadlines: upcomingDeadlinesDocs.map((d) => d.toJSON()),
        recentTasks: recentTasksDocs.map((d) => d.toJSON()),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
  addSubtask,
  updateSubtask,
  deleteSubtask,
  getTaskStats,
};
