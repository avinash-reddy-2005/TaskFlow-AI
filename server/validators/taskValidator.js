const { body, param } = require('express-validator');
const { PRIORITIES, STATUSES } = require('../models/Task');

const taskIdParamRules = [
  param('id').isMongoId().withMessage('Invalid task ID'),
];

const validateOptionalNullableCategory = body('category')
  .optional({ nullable: true })
  .custom((val) => {
    if (val === null || val === '') return true;
    return /^[a-f\d]{24}$/i.test(String(val));
  })
  .withMessage('Invalid category ID');

const validateOptionalNullableDeadline = body('deadline')
  .optional({ nullable: true })
  .custom((val) => {
    if (val === null || val === '') return true;
    const parsed = new Date(val);
    return !Number.isNaN(parsed.getTime());
  })
  .withMessage('Deadline must be a valid date');

const validateSubtasksArray = body('subtasks')
  .optional()
  .isArray({ max: 50 })
  .withMessage('Subtasks must be an array of up to 50 items')
  .custom((items) => {
    for (const item of items) {
      if (!item || typeof item !== 'object') {
        throw new Error('Each subtask must be an object');
      }
      if (typeof item.title !== 'string' || item.title.trim().length === 0) {
        throw new Error('Each subtask must have a non-empty title');
      }
      if (item.title.trim().length > 200) {
        throw new Error('Subtask title must not exceed 200 characters');
      }
      if (item.completed !== undefined && typeof item.completed !== 'boolean') {
        throw new Error('Subtask completed flag must be a boolean');
      }
    }
    return true;
  });

const createTaskRules = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Task title is required')
    .isLength({ max: 160 })
    .withMessage('Task title must not exceed 160 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be text')
    .isLength({ max: 3000 })
    .withMessage('Description must not exceed 3000 characters'),
  validateOptionalNullableCategory,
  body('priority')
    .optional()
    .isIn(PRIORITIES)
    .withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
  body('status')
    .optional()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  validateOptionalNullableDeadline,
  validateSubtasksArray,
];

const updateTaskRules = [
  ...taskIdParamRules,
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Task title cannot be empty')
    .isLength({ max: 160 })
    .withMessage('Task title must not exceed 160 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be text')
    .isLength({ max: 3000 })
    .withMessage('Description must not exceed 3000 characters'),
  validateOptionalNullableCategory,
  body('priority')
    .optional()
    .isIn(PRIORITIES)
    .withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
  body('status')
    .optional()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  validateOptionalNullableDeadline,
  validateSubtasksArray,
];

const updateStatusRules = [
  ...taskIdParamRules,
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
];

const subtaskCreateRules = [
  ...taskIdParamRules,
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Subtask title is required')
    .isLength({ max: 200 })
    .withMessage('Subtask title must not exceed 200 characters'),
  body('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean'),
];

const subtaskUpdateRules = [
  ...taskIdParamRules,
  param('subtaskId').isMongoId().withMessage('Invalid subtask ID'),
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Subtask title cannot be empty')
    .isLength({ max: 200 })
    .withMessage('Subtask title must not exceed 200 characters'),
  body('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean'),
];

const subtaskDeleteRules = [
  ...taskIdParamRules,
  param('subtaskId').isMongoId().withMessage('Invalid subtask ID'),
];

module.exports = {
  taskIdParamRules,
  createTaskRules,
  updateTaskRules,
  updateStatusRules,
  subtaskCreateRules,
  subtaskUpdateRules,
  subtaskDeleteRules,
};
