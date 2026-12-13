import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { UserChecklist } from '../models/UserChecklist.js';
import { generateChecklist } from '../services/rulesEngine.js';

const router = express.Router();

const createChecklistSchema = z.object({
  fromState: z.string().trim().min(2),
  toState: z.string().trim().min(2),
  moveDate: z.coerce.date(),
  facts: z
    .object({
      isRenting: z.boolean().optional().default(true),
      hasVehicle: z.boolean().optional().default(false),
      needsGasConnection: z.boolean().optional().default(false),
    })
    .passthrough()
    .optional()
    .default({}),
});

const updateItemSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done', 'skipped']).optional(),
  notes: z.string().max(1000).optional(),
  linkedDocs: z.array(z.string()).optional(),
});

router.use(requireAuth);

router.post('/', validateBody(createChecklistSchema), async (req, res, next) => {
  try {
    const { fromState, toState, moveDate, facts } = req.body;
    const { version, items } = generateChecklist(fromState, toState, facts, moveDate);

    await UserChecklist.updateMany({ user: req.user._id, isActive: true }, { isActive: false });

    const checklist = await UserChecklist.create({
      user: req.user._id,
      fromState,
      toState,
      moveDate,
      facts,
      items,
      generatedFromRulesVersion: version,
      isActive: true,
    });

    res.status(201).json({ checklist });
  } catch (err) {
    next(err);
  }
});

router.get('/active', async (req, res, next) => {
  try {
    const checklist = await UserChecklist.findOne({ user: req.user._id, isActive: true }).sort({
      createdAt: -1,
    });
    if (!checklist) {
      return next(new AppError(404, 'No active checklist found', 'NOT_FOUND'));
    }
    res.json({ checklist });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/items/:key', validateBody(updateItemSchema), async (req, res, next) => {
  try {
    const checklist = await UserChecklist.findOne({ _id: req.params.id, user: req.user._id });
    if (!checklist) {
      return next(new AppError(404, 'Checklist not found', 'NOT_FOUND'));
    }

    const item = checklist.items.find((i) => i.templateKey === req.params.key);
    if (!item) {
      return next(new AppError(404, 'Checklist item not found', 'NOT_FOUND'));
    }

    if (req.body.status !== undefined) item.status = req.body.status;
    if (req.body.notes !== undefined) item.notes = req.body.notes;
    if (req.body.linkedDocs !== undefined) item.linkedDocs = req.body.linkedDocs;

    await checklist.save();
    res.json({ checklist });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/regenerate', async (req, res, next) => {
  try {
    const checklist = await UserChecklist.findOne({ _id: req.params.id, user: req.user._id });
    if (!checklist) {
      return next(new AppError(404, 'Checklist not found', 'NOT_FOUND'));
    }

    const existingByKey = new Map(checklist.items.map((i) => [i.templateKey, i]));
    const { version, items } = generateChecklist(
      checklist.fromState,
      checklist.toState,
      checklist.facts,
      checklist.moveDate
    );

    checklist.items = items.map((item) => {
      const prev = existingByKey.get(item.templateKey);
      if (!prev) return item;
      return {
        ...item,
        status: prev.status,
        notes: prev.notes,
        linkedDocs: prev.linkedDocs,
      };
    });
    checklist.generatedFromRulesVersion = version;

    await checklist.save();
    res.json({ checklist });
  } catch (err) {
    next(err);
  }
});

export default router;
