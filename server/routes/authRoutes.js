const express = require('express');
const {
  register,
  login,
  logout,
  getMe,
  getCsrfToken,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { verifyCsrf } = require('../middleware/csrfMiddleware');
const { authLimiter } = require('../middleware/rateLimitMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const { registerRules, loginRules } = require('../validators/authValidator');

const router = express.Router();

router.get('/csrf-token', getCsrfToken);
router.post('/register', authLimiter, registerRules, validateRequest, register);
router.post('/login', authLimiter, loginRules, validateRequest, login);
router.post('/logout', verifyCsrf, logout);
router.get('/me', protect, getMe);

module.exports = router;
