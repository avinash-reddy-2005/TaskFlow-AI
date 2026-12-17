const express = require('express');
const {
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
} = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');
const { verifyCsrf } = require('../middleware/csrfMiddleware');
const { aiLimiter } = require('../middleware/rateLimitMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  generateDescriptionRules,
  breakdownTaskRules,
  productivitySuggestionsRules,
  conversationIdParamRules,
  createConversationRules,
  renameConversationRules,
  chatRules,
} = require('../validators/aiValidator');

const router = express.Router();

router.use(protect, verifyCsrf);

router.get('/status', getStatus);
router.post('/generate-description', aiLimiter, generateDescriptionRules, validateRequest, generateDescription);
router.post('/breakdown-task', aiLimiter, breakdownTaskRules, validateRequest, breakdownTask);
router.post(
  '/productivity-suggestions',
  aiLimiter,
  productivitySuggestionsRules,
  validateRequest,
  getProductivitySuggestions
);

router
  .route('/conversations')
  .get(listConversations)
  .post(createConversationRules, validateRequest, createConversation)
  .delete(clearConversations);

router
  .route('/conversations/:id')
  .get(conversationIdParamRules, validateRequest, getConversation)
  .patch(renameConversationRules, validateRequest, renameConversation)
  .delete(conversationIdParamRules, validateRequest, deleteConversation);

router.post('/chat', aiLimiter, chatRules, validateRequest, chatWithAssistant);

module.exports = router;
