const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const { issueCsrfCookie, clearCsrfCookie } = require('../middleware/csrfMiddleware');

const signToken = (userId) => {
  const jti = crypto.randomUUID();
  return jwt.sign({ id: userId, jti }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
};

const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: config.isProduction,
  sameSite: config.isProduction ? 'none' : 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const sendAuthResponse = (res, statusCode, user, message) => {
  const token = signToken(user._id.toString());
  res.cookie('token', token, getAuthCookieOptions());
  const csrfToken = issueCsrfCookie(res);

  return res.status(statusCode).json({
    success: true,
    message,
    data: {
      user: user.toJSON(),
      csrfToken,
    },
  });
};

const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });

    return sendAuthResponse(res, 201, user, 'Account registered successfully');
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    return sendAuthResponse(res, 200, user, 'Logged in successfully');
  } catch (error) {
    return next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];
    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwtSecret);
        if (decoded?.jti && decoded?.exp) {
          await RevokedToken.updateOne(
            { jti: decoded.jti },
            { jti: decoded.jti, expiresAt: new Date(decoded.exp * 1000) },
            { upsert: true }
          );
        }
      } catch (_err) {
        // Ignore invalid/expired token on logout and still clear cookies
      }
    }

    res.clearCookie('token', {
      httpOnly: true,
      secure: config.isProduction,
      sameSite: config.isProduction ? 'none' : 'lax',
      path: '/',
    });
    clearCsrfCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    return next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const csrfToken = req.cookies?.csrfToken || issueCsrfCookie(res);
    return res.status(200).json({
      success: true,
      data: {
        user: req.user.toJSON(),
        csrfToken,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getCsrfToken = (req, res) => {
  const csrfToken = req.cookies?.csrfToken || issueCsrfCookie(res);
  return res.status(200).json({
    success: true,
    data: { csrfToken },
  });
};

module.exports = {
  register,
  login,
  logout,
  getMe,
  getCsrfToken,
};
