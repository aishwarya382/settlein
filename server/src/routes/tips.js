import express from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { Tip } from '../models/Tip.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';

const router = express.Router();

const HIGH_TRUST_THRESHOLD = 20;
const AUTO_HIDE_REPORTS = 3;
const BLOCKED_KEYWORDS = ['guaranteed profit', 'crypto', 'whatsapp me', 'telegram'];

const createTipSchema = z.object({
  city: z.string().trim().min(2).max(60),
  type: z.enum(['rental_scam', 'broker', 'auto_fare', 'tip']),
  title: z.string().trim().min(5).max(140),
  body: z.string().trim().min(10).max(2000),
});

const voteSchema = z.object({
  value: z.union([z.literal(1), z.literal(-1)]),
});

const reportSchema = z.object({
  reason: z.string().trim().min(3).max(200),
});

const moderateSchema = z.object({
  action: z.enum(['approve', 'reject']),
  note: z.string().max(300).optional().default(''),
});

function preScreenContent(title, body) {
  const combined = `${title} ${body}`.toLowerCase();
  if (/(https?:\/\/|www\.)/i.test(combined)) {
    return 'Links are not allowed in tips';
  }
  if (/(\+91[\s-]?)?[6-9]\d{9}/.test(combined)) {
    return 'Phone numbers are not allowed in tips';
  }
  if (BLOCKED_KEYWORDS.some((kw) => combined.includes(kw))) {
    return 'Content triggered spam keyword filter';
  }
  return null;
}

router.get('/', async (req, res, next) => {
  try {
    const filter = { status: 'approved' };
    if (req.query.city) filter.city = new RegExp(`^${req.query.city}$`, 'i');
    if (req.query.type) filter.type = req.query.type;
    const tips = await Tip.find(filter).populate('author', 'name trustScore').sort({ createdAt: -1 });
    res.json({ tips });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, validateBody(createTipSchema), async (req, res, next) => {
  try {
    const { city, type, title, body } = req.body;
    const rejectionReason = preScreenContent(title, body);
    if (rejectionReason) {
      return next(new AppError(400, rejectionReason, 'PRESCREEN_BLOCKED'));
    }

    const dup = await Tip.findOne({ author: req.user._id, title, city });
    if (dup) {
      return next(new AppError(409, 'Duplicate tip detected', 'DUPLICATE_TIP'));
    }

    const status = req.user.trustScore >= HIGH_TRUST_THRESHOLD ? 'approved' : 'pending';
    const tip = await Tip.create({
      author: req.user._id,
      city,
      type,
      title,
      body,
      status,
    });

    await AuditLog.create({
      actor: req.user._id,
      action: 'tip.create',
      targetType: 'Tip',
      targetId: tip._id,
      metadata: { status },
    });

    res.status(201).json({ tip });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/vote', requireAuth, validateBody(voteSchema), async (req, res, next) => {
  try {
    const tip = await Tip.findById(req.params.id);
    if (!tip) return next(new AppError(404, 'Tip not found', 'NOT_FOUND'));

    const weight = req.user.trustScore >= HIGH_TRUST_THRESHOLD ? 2 : 1;
    const existing = tip.votes.find((v) => v.user.toString() === req.user._id.toString());
    if (existing) {
      existing.value = req.body.value;
      existing.weight = weight;
    } else {
      tip.votes.push({ user: req.user._id, value: req.body.value, weight });
    }

    tip.score = tip.votes.reduce((sum, v) => sum + v.value * v.weight, 0);
    await tip.save();

    await User.findByIdAndUpdate(tip.author, {
      $inc: { trustScore: req.body.value > 0 ? 1 : -1 },
    });

    res.json({ tip });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/report', requireAuth, validateBody(reportSchema), async (req, res, next) => {
  try {
    const tip = await Tip.findById(req.params.id);
    if (!tip) return next(new AppError(404, 'Tip not found', 'NOT_FOUND'));

    const alreadyReported = tip.reports.some((r) => r.user.toString() === req.user._id.toString());
    if (!alreadyReported) {
      tip.reports.push({ user: req.user._id, reason: req.body.reason });
    }

    if (tip.reports.length >= AUTO_HIDE_REPORTS) {
      tip.status = 'flagged';
    }
    await tip.save();

    await AuditLog.create({
      actor: req.user._id,
      action: 'tip.report',
      targetType: 'Tip',
      targetId: tip._id,
      metadata: { reportCount: tip.reports.length, status: tip.status },
    });

    res.json({ tip });
  } catch (err) {
    next(err);
  }
});

router.get('/moderation/queue', requireAuth, requireRole('moderator', 'admin'), async (_req, res, next) => {
  try {
    const queue = await Tip.find({ status: { $in: ['pending', 'flagged'] } })
      .populate('author', 'name email trustScore')
      .sort({ createdAt: 1 });
    res.json({ queue });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/moderate',
  requireAuth,
  requireRole('moderator', 'admin'),
  validateBody(moderateSchema),
  async (req, res, next) => {
    try {
      const tip = await Tip.findById(req.params.id);
      if (!tip) return next(new AppError(404, 'Tip not found', 'NOT_FOUND'));

      tip.status = req.body.action === 'approve' ? 'approved' : 'rejected';
      tip.moderation = {
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        note: req.body.note,
      };
      await tip.save();

      await AuditLog.create({
        actor: req.user._id,
        action: `tip.moderate.${req.body.action}`,
        targetType: 'Tip',
        targetId: tip._id,
        metadata: { note: req.body.note },
      });

      res.json({ tip });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
