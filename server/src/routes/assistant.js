import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { parseMoveAndAnswer, translateText } from '../services/assistantService.js';

const router = Router();
router.use(requireAuth);

const parseMoveSchema = z.object({
  message: z.string().trim().min(2).max(2000),
  language: z.string().trim().min(2).max(50).optional(),
});

const translateSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  targetLanguage: z.string().trim().min(2).max(50).default('Kannada'),
  sourceLanguage: z.string().trim().min(2).max(50).default('English'),
});

router.post('/parse-move', validateBody(parseMoveSchema), async (req, res, next) => {
  try {
    const result = await parseMoveAndAnswer(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/translate', validateBody(translateSchema), async (req, res, next) => {
  try {
    const result = await translateText(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
