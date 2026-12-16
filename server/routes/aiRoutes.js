const express = require('express');
const {
  getStatus,
  generateDescription,
  breakdownTask,
  getProductivitySuggestions,
} = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');
const { verifyCsrf } = require('../middleware/csrfMiddleware');
const { aiLimiter } = require('../middleware/rateLimitMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  generateDescriptionRules,
  breakdownTaskRules,
  productivitySuggestionsRules,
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

module.exports = router;
