const { body, param } = require('express-validator');

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

const categoryIdParamRules = [
  param('id').isMongoId().withMessage('Invalid category ID'),
];

const createCategoryRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 1, max: 50 })
    .withMessage('Category name must not exceed 50 characters'),
  body('color')
    .optional()
    .trim()
    .matches(HEX_COLOR_REGEX)
    .withMessage('Color must be a valid 6-digit hex code (e.g. #6366f1)'),
];

const updateCategoryRules = [
  ...categoryIdParamRules,
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Category name cannot be empty')
    .isLength({ min: 1, max: 50 })
    .withMessage('Category name must not exceed 50 characters'),
  body('color')
    .optional()
    .trim()
    .matches(HEX_COLOR_REGEX)
    .withMessage('Color must be a valid 6-digit hex code (e.g. #6366f1)'),
];

module.exports = {
  categoryIdParamRules,
  createCategoryRules,
  updateCategoryRules,
};
