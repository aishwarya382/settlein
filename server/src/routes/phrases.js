import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { PhraseCard } from '../models/PhraseCard.js';
import { UserPhraseProgress } from '../models/UserPhraseProgress.js';

const router = express.Router();

const reviewSchema = z.object({
  quality: z.number().int().min(0).max(5),
});

const translateSchema = z.object({
  text: z.string().trim().min(1).max(300),
  sourceLang: z.string().default('en'),
  targetLang: z.enum(['kn', 'hi']).default('kn'),
});

export function computeNextReview(progress, quality, now = new Date()) {
  let repetitions = progress?.repetitions || 0;
  let intervalDays = progress?.intervalDays || 0;
  let easeFactor = progress?.easeFactor || 2.5;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 6;
    else intervalDays = Math.round(intervalDays * easeFactor);
    repetitions += 1;
  }

  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  const nextReviewAt = new Date(now.getTime() + intervalDays * 86400000);

  return { repetitions, intervalDays, easeFactor, nextReviewAt, lastQuality: quality };
}

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.language) filter.language = req.query.language;
    if (req.query.category) filter.category = req.query.category;
    const phrases = await PhraseCard.find(filter).sort({ difficulty: 1, createdAt: 1 });
    res.json({ phrases });
  } catch (err) {
    next(err);
  }
});

router.get('/queue', requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.language) filter.language = req.query.language;
    if (req.query.category) filter.category = req.query.category;

    const cards = await PhraseCard.find(filter);
    const progresses = await UserPhraseProgress.find({ user: req.user._id });
    const progressByPhrase = new Map(progresses.map((p) => [p.phrase.toString(), p]));
    const now = new Date();

    const queue = cards.filter((card) => {
      const prog = progressByPhrase.get(card._id.toString());
      return !prog || new Date(prog.nextReviewAt) <= now;
    });

    res.json({ queue });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/review', requireAuth, validateBody(reviewSchema), async (req, res, next) => {
  try {
    const card = await PhraseCard.findById(req.params.id);
    if (!card) {
      return next(new AppError(404, 'Phrase not found', 'NOT_FOUND'));
    }

    const existing = await UserPhraseProgress.findOne({ user: req.user._id, phrase: card._id });
    const nextState = computeNextReview(existing, req.body.quality);

    const progress = await UserPhraseProgress.findOneAndUpdate(
      { user: req.user._id, phrase: card._id },
      { $set: nextState },
      { new: true, upsert: true }
    );

    res.json({ progress });
  } catch (err) {
    next(err);
  }
});

router.post('/translate', validateBody(translateSchema), async (req, res, next) => {
  try {
    const { text, sourceLang, targetLang } = req.body;
    const normalized = text.trim().toLowerCase();

    const cards = await PhraseCard.find({ language: targetLang });
    const match = cards.find(
      (c) =>
        c.english.toLowerCase().includes(normalized) ||
        normalized.includes(c.english.toLowerCase().replace(/\s*\(\d+\)$/, ''))
    );

    if (match) {
      return res.json({
        translatedText: match.native,
        transliteration: match.transliteration,
        matched: true,
      });
    }

    const src = (sourceLang || 'en').split('-')[0];
    if (src !== targetLang) {
      try {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
          text
        )}&langpair=${encodeURIComponent(src)}|${encodeURIComponent(targetLang)}`;
        const apiRes = await fetch(url);
        if (apiRes.ok) {
          const data = await apiRes.json();
          const translatedText = data?.responseData?.translatedText;
          if (translatedText) {
            return res.json({
              translatedText,
              transliteration: `Translated from ${src.toUpperCase()} → ${targetLang.toUpperCase()}`,
              matched: true,
            });
          }
        }
      } catch {
        // Fallback below if offline
      }
    }

    return res.json({
      translatedText: text,
      transliteration: `[${targetLang.toUpperCase()}] ${text}`,
      matched: false,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/tts', async (req, res, next) => {
  try {
    const text = String(req.query.text || '').trim();
    const lang = String(req.query.lang || 'kn');
    if (!text) return next(new AppError(400, 'text is required', 'TEXT_REQUIRED'));

    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
      text
    )}&tl=${encodeURIComponent(lang)}&client=tw-ob`;
    const ttsRes = await fetch(ttsUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!ttsRes.ok) {
      return next(new AppError(502, 'TTS service unavailable', 'TTS_ERROR'));
    }
    const buf = Buffer.from(await ttsRes.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

export default router;
