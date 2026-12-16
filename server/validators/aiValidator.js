const { body } = require('express-validator');

const generateDescriptionRules = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Task title is required')
    .isLength({ min: 2, max: 160 })
    .withMessage('Task title must be between 2 and 160 characters'),
  body('context')
    .optional()
    .isString()
    .withMessage('Context must be text')
    .isLength({ max: 500 })
    .withMessage('Context must not exceed 500 characters'),
  body('category')
    .optional()
    .isString()
    .withMessage('Category must be text')
    .isLength({ max: 60 })
    .withMessage('Category must not exceed 60 characters'),
];

const breakdownTaskRules = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Task title is required')
    .isLength({ min: 2, max: 160 })
    .withMessage('Task title must be between 2 and 160 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be text')
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),
];

const productivitySuggestionsRules = [
  body('focus')
    .optional()
    .isString()
    .isLength({ max: 120 })
    .withMessage('Focus must not exceed 120 characters'),
];

module.exports = {
  generateDescriptionRules,
  breakdownTaskRules,
  productivitySuggestionsRules,
};
