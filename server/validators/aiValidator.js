const { body, param } = require('express-validator');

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

const conversationIdParamRules = [
  param('id').isMongoId().withMessage('Invalid conversation ID'),
];

const createConversationRules = [
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Conversation title cannot be empty')
    .isLength({ max: 120 })
    .withMessage('Conversation title must not exceed 120 characters'),
];

const renameConversationRules = [
  ...conversationIdParamRules,
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Conversation title is required')
    .isLength({ max: 120 })
    .withMessage('Conversation title must not exceed 120 characters'),
];

const chatRules = [
  body('conversationId')
    .optional({ nullable: true })
    .custom((val) => {
      if (val === null || val === '') return true;
      return /^[a-f\d]{24}$/i.test(String(val));
    })
    .withMessage('Invalid conversation ID'),
  body('regenerate')
    .optional()
    .isBoolean()
    .withMessage('Regenerate flag must be a boolean'),
  body('stream')
    .optional()
    .isBoolean()
    .withMessage('Stream flag must be a boolean'),
  body('message')
    .custom((val, { req }) => {
      if (req.body.regenerate === true) return true;
      if (typeof val !== 'string' || !val.trim()) {
        throw new Error('Message is required');
      }
      if (val.trim().length > 4000) {
        throw new Error('Message must not exceed 4000 characters');
      }
      return true;
    }),
];

module.exports = {
  generateDescriptionRules,
  breakdownTaskRules,
  productivitySuggestionsRules,
  conversationIdParamRules,
  createConversationRules,
  renameConversationRules,
  chatRules,
};
