const express = require('express');
const {
  register,
  login,
  googleLogin,
  forgotPassword,
  resetPassword,
  setPassword,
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
router.post('/google', authLimiter, googleLogin);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password/:token', authLimiter, resetPassword);
router.post('/set-password', protect, verifyCsrf, setPassword);
router.post('/logout', verifyCsrf, logout);
router.get('/me', protect, getMe);

module.exports = router;
