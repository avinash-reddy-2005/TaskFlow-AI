const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const nodemailer = require('nodemailer');
const config = require('../config/env');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const { issueCsrfCookie, clearCsrfCookie } = require('../middleware/csrfMiddleware');
const { seedDefaultCategoriesForUser } = require('../services/categorySeedService');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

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

    await seedDefaultCategoriesForUser(user._id);
    user.defaultCategoriesSeeded = true;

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

    if (!user.password && user.googleId) {
      return res.status(400).json({
        success: false,
        message: 'This account uses Google Sign-In. Please sign in with Google or set a password in your Profile.',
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

const googleLogin = async (req, res, next) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({
        success: false,
        message: 'Google credential token is required',
      });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;
    const normalizedEmail = email.trim().toLowerCase();

    let user = await User.findOne({ email: normalizedEmail }).select('+password');
    let isNewUser = false;

    if (user) {
      let updated = false;
      if (!user.googleId) {
        user.googleId = googleId;
        updated = true;
      }
      if (!user.avatar && picture) {
        user.avatar = picture;
        updated = true;
      }
      if (updated) {
        await user.save();
      }
    } else {
      isNewUser = true;
      user = await User.create({
        name: name?.trim() || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        googleId,
        avatar: picture,
      });

      await seedDefaultCategoriesForUser(user._id);
      user.defaultCategoriesSeeded = true;
      await user.save();
    }

    const token = signToken(user._id.toString());
    res.cookie('token', token, getAuthCookieOptions());
    const csrfToken = issueCsrfCookie(res);

    return res.status(200).json({
      success: true,
      message: isNewUser ? 'Account created with Google' : 'Signed in with Google successfully',
      data: {
        user: user.toJSON(),
        csrfToken,
        isNewUser,
      },
    });
  } catch (error) {
    return next(error);
  }
};


const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your email address',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account exists with that email, a password reset link has been sent.',
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000; // 15 minutes
    await user.save({ validateBeforeSave: false });

    const clientBaseUrl = config.clientUrl.split(',')[0].trim();
    const resetUrl = `${clientBaseUrl}/reset-password/${rawToken}`;

    if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
      console.log('DEV PASSWORD RESET LINK:', resetUrl);
      return res.status(200).json({
        success: true,
        message: 'Dev mode: Check your backend terminal for the reset link.',
      });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: `"TaskFlow AI" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: 'Reset your TaskFlow AI password',
      html: `
        <div style="font-family: Inter, sans-serif; color: #0D1F23; max-width: 480px; margin: 0 auto;">
          <h2>Reset Your Password</h2>
          <p>We received a request to reset the password for your TaskFlow AI account.</p>
          <p>Click the button below to choose a new password. This link expires in <strong>15 minutes</strong>.</p>
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background: #132E35; color: #FFFFFF; text-decoration: none; border-radius: 10px; font-weight: 600; margin: 16px 0;">
            Reset Password
          </a>
          <p style="font-size: 13px; color: #5A636A;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    return res.status(200).json({
      success: true,
      message: 'If an account exists with that email, a password reset link has been sent.',
    });
  } catch (error) {
    return next(error);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    }).select('+password +resetPasswordToken +resetPasswordExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset link',
      });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return sendAuthResponse(res, 200, user, 'Password reset successfully');
  } catch (error) {
    return next(error);
  }
};

const setPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters',
      });
    }

    const user = await User.findById(req.user._id).select('+password');

    if (user.password) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required',
        });
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Current password is incorrect',
        });
      }
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
      data: {
        user: user.toJSON(),
      },
    });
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
const userWithPwdFlag = await User.findById(req.user._id).select('+password');
const csrfToken = req.cookies?.csrfToken || issueCsrfCookie(res);
return res.status(200).json({
success: true,
data: {
user: userWithPwdFlag.toJSON(),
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
googleLogin,
forgotPassword,
resetPassword,
setPassword,
logout,
getMe,
getCsrfToken,
};