import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { User } from '../models/User.js';
import { BuddyRequest } from '../models/BuddyRequest.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { AuditLog } from '../models/AuditLog.js';

const router = express.Router();

const profileSchema = z.object({
  enabled: z.boolean(),
  bio: z.string().max(500).optional().default(''),
  interests: z.array(z.string()).optional().default([]),
});

const requestSchema = z.object({
  toUserId: z.string().min(1),
  message: z.string().max(300).optional().default(''),
});

const respondSchema = z.object({
  action: z.enum(['accept', 'decline']),
});

const reportUserSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

router.use(requireAuth);

router.patch('/profile', validateBody(profileSchema), async (req, res, next) => {
  try {
    req.user.buddyProfile = {
      ...req.user.buddyProfile?.toObject?.(),
      enabled: req.body.enabled,
      bio: req.body.bio,
      interests: req.body.interests,
    };
    await req.user.save();
    res.json({ buddyProfile: req.user.buddyProfile });
  } catch (err) {
    next(err);
  }
});

router.get('/matches', async (req, res, next) => {
  try {
    const blocked = req.user.buddyProfile?.blockedUsers || [];
    const query = {
      _id: { $ne: req.user._id, $nin: blocked },
      'buddyProfile.enabled': true,
    };
    if (req.user.homeState) query.homeState = req.user.homeState;
    if (req.user.currentCity) query.currentCity = req.user.currentCity;
    if (req.user.preferredLanguage) query.preferredLanguage = req.user.preferredLanguage;
    if (req.user.moveDate) {
      const center = new Date(req.user.moveDate).getTime();
      query.moveDate = {
        $gte: new Date(center - 30 * 86400000),
        $lte: new Date(center + 30 * 86400000),
      };
    }

    const matches = await User.find(query).select(
      'name homeState currentCity preferredLanguage moveDate buddyProfile'
    );
    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

router.post('/requests', validateBody(requestSchema), async (req, res, next) => {
  try {
    if (req.body.toUserId === req.user._id.toString()) {
      return next(new AppError(400, 'Cannot send buddy request to yourself', 'INVALID_TARGET'));
    }
    const reqDoc = await BuddyRequest.create({
      fromUser: req.user._id,
      toUser: req.body.toUserId,
      message: req.body.message,
    });
    res.status(201).json({ request: reqDoc });
  } catch (err) {
    next(err);
  }
});

router.post('/requests/:id/respond', validateBody(respondSchema), async (req, res, next) => {
  try {
    const reqDoc = await BuddyRequest.findById(req.params.id);
    if (!reqDoc) return next(new AppError(404, 'Buddy request not found', 'NOT_FOUND'));
    if (reqDoc.toUser.toString() !== req.user._id.toString()) {
      return next(new AppError(403, 'Not authorized to respond', 'FORBIDDEN'));
    }

    reqDoc.status = req.body.action === 'accept' ? 'accepted' : 'declined';
    await reqDoc.save();

    let conversation = null;
    if (reqDoc.status === 'accepted') {
      conversation = await Conversation.create({
        participants: [reqDoc.fromUser, reqDoc.toUser],
      });
    }

    res.json({ request: reqDoc, conversation });
  } catch (err) {
    next(err);
  }
});

router.get('/conversations', async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ participants: req.user._id }).populate(
      'participants',
      'name currentCity'
    );
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

router.get('/conversations/:id/messages', async (req, res, next) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv) return next(new AppError(404, 'Conversation not found', 'NOT_FOUND'));
    const isParticipant = conv.participants.some((p) => p.toString() === req.user._id.toString());
    if (!isParticipant) return next(new AppError(403, 'Access denied', 'FORBIDDEN'));

    const messages = await Message.find({ conversation: conv._id }).sort({ createdAt: 1 });
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.post('/:userId/block', async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { 'buddyProfile.blockedUsers': req.params.userId },
    });
    res.json({ blocked: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:userId/report', validateBody(reportUserSchema), async (req, res, next) => {
  try {
    await AuditLog.create({
      actor: req.user._id,
      action: 'buddy.report',
      targetType: 'User',
      targetId: req.params.userId,
      metadata: { reason: req.body.reason },
    });
    res.json({ reported: true });
  } catch (err) {
    next(err);
  }
});

export default router;
