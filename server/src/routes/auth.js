import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  homeState: z.string().trim().optional().default(''),
  currentState: z.string().trim().optional().default(''),
  currentCity: z.string().trim().optional().default(''),
  preferredLanguage: z.enum(['en', 'hi', 'kn', 'ta', 'te', 'mr']).optional().default('en'),
  moveDate: z.coerce.date().nullable().optional().default(null),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  homeState: z.string().trim().optional(),
  currentState: z.string().trim().optional(),
  currentCity: z.string().trim().optional(),
  preferredLanguage: z.enum(['en', 'hi', 'kn', 'ta', 'te', 'mr']).optional(),
  moveDate: z.coerce.date().nullable().optional(),
});

function signTokens(user) {
  const accessToken = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
  const refreshToken = jwt.sign(
    { sub: user._id.toString(), type: 'refresh', jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
  );
  return { accessToken, refreshToken };
}

function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const existing = await User.findOne({ email: req.body.email.toLowerCase() });
    if (existing) {
      return next(new AppError(409, 'Email already registered', 'EMAIL_EXISTS'));
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({
      ...req.body,
      email: req.body.email.toLowerCase(),
      passwordHash,
    });

    const { accessToken, refreshToken } = signTokens(user);
    user.refreshTokens = [refreshToken];
    await user.save();
    console.log(`[auth] Registered user ${user.email} (${user._id})`);

    setRefreshCookie(res, refreshToken);
    return res.status(201).json({
      user: user.toSafeJSON(),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase();
    const user = await User.findOne({ email }).select('+passwordHash +refreshTokens');
    if (!user) {
      console.warn(`[auth] Login failed: user not found for ${email}`);
      return next(new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS'));
    }

    const valid = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!valid) {
      console.warn(`[auth] Login failed: wrong password for ${email}`);
      return next(new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS'));
    }
    console.log(`[auth] Login success for ${email}`);

    const { accessToken, refreshToken } = signTokens(user);
    user.refreshTokens = [...user.refreshTokens.slice(-4), refreshToken];
    await user.save();

    setRefreshCookie(res, refreshToken);
    return res.json({
      user: user.toSafeJSON(),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', validateBody(refreshSchema), async (req, res, next) => {
  try {
    const token = req.body.refreshToken || req.cookies?.refreshToken;
    if (!token) {
      return next(new AppError(401, 'Refresh token required', 'UNAUTHORIZED'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
    } catch {
      return next(new AppError(401, 'Invalid or expired refresh token', 'UNAUTHORIZED'));
    }

    const user = await User.findById(payload.sub).select('+refreshTokens');
    if (!user || !user.refreshTokens.includes(token)) {
      return next(new AppError(401, 'Refresh token revoked', 'UNAUTHORIZED'));
    }

    const { accessToken, refreshToken: newRefreshToken } = signTokens(user);
    user.refreshTokens = [...user.refreshTokens.filter((t) => t !== token), newRefreshToken];
    await user.save();

    setRefreshCookie(res, newRefreshToken);
    return res.json({
      accessToken,
      refreshToken: newRefreshToken,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = req.body?.refreshToken || req.cookies?.refreshToken;
    if (token) {
      try {
        const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
        await User.findByIdAndUpdate(payload.sub, { $pull: { refreshTokens: token } });
      } catch {
        // Ignore expired/invalid token on logout
      }
    }
    res.clearCookie('refreshToken');
    return res.json({ message: 'Logged out' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

router.patch('/me', requireAuth, validateBody(updateMeSchema), async (req, res, next) => {
  try {
    Object.assign(req.user, req.body);
    await req.user.save();
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.get('/admin-check', requireAuth, requireRole('admin', 'moderator'), (req, res) => {
  res.json({ ok: true, role: req.user.role });
});

export default router;
