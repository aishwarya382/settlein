import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { DocumentRecord } from '../models/DocumentRecord.js';
import { AuditLog } from '../models/AuditLog.js';
import { User } from '../models/User.js';
import { decryptBuffer, encryptBuffer } from '../services/cryptoService.js';

const router = express.Router();

const ALLOWED_MIME = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const SENSITIVE_TYPES = new Set(['aadhaar', 'pan']);

function getStorageDir() {
  return path.resolve(process.env.LOCKER_STORAGE_DIR || './uploads/locker');
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new AppError(400, `Unsupported MIME type: ${file.mimetype}`, 'INVALID_MIME'));
    }
    cb(null, true);
  },
});

const uploadMetaSchema = z.object({
  label: z.string().trim().min(1).max(120),
  type: z.enum(['aadhaar', 'pan', 'rental_agreement', 'rc_book', 'driving_licence', 'gas_voucher', 'other']),
  expiresAt: z.coerce.date().nullable().optional().default(null),
});

router.use(requireAuth);

router.post('/', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError(400, 'File is required', 'FILE_REQUIRED'));
    }

    const meta = uploadMetaSchema.parse(req.body);
    const { ciphertext, sha256, crypto: cryptoMeta } = encryptBuffer(req.file.buffer);
    const storageKey = `${req.user._id}/${crypto.randomUUID()}.enc`;

    const fullPath = path.join(getStorageDir(), storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, ciphertext);

    const doc = await DocumentRecord.create({
      owner: req.user._id,
      label: meta.label,
      type: meta.type,
      storageKey,
      crypto: cryptoMeta,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      sha256,
      expiresAt: meta.expiresAt,
    });

    await AuditLog.create({
      actor: req.user._id,
      action: 'document.upload',
      targetType: 'DocumentRecord',
      targetId: doc._id,
      metadata: { type: doc.type, sizeBytes: doc.sizeBytes },
    });

    res.status(201).json({
      document: {
        id: doc._id,
        label: doc.label,
        type: doc.type,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        expiresAt: doc.expiresAt,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const docs = await DocumentRecord.find({ owner: req.user._id })
      .select('-crypto.wrappedDek')
      .sort({ createdAt: -1 });
    res.json({ documents: docs });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', async (req, res, next) => {
  try {
    const doc = await DocumentRecord.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'NOT_FOUND'));
    }
    if (doc.owner.toString() !== req.user._id.toString()) {
      return next(new AppError(403, 'Access denied', 'FORBIDDEN'));
    }

    if (SENSITIVE_TYPES.has(doc.type)) {
      const reauthPassword = req.headers['x-reauth-password'];
      if (!reauthPassword || typeof reauthPassword !== 'string') {
        return next(new AppError(403, 'Password re-authentication required for Aadhaar/PAN', 'REAUTH_REQUIRED'));
      }
      const userWithHash = await User.findById(req.user._id).select('+passwordHash');
      const ok = await bcrypt.compare(reauthPassword, userWithHash.passwordHash);
      if (!ok) {
        return next(new AppError(403, 'Invalid re-authentication password', 'REAUTH_FAILED'));
      }
    }

    const fullPath = path.join(getStorageDir(), doc.storageKey);
    const ciphertext = await fs.readFile(fullPath);
    const plaintext = decryptBuffer(ciphertext, doc.crypto);

    await AuditLog.create({
      actor: req.user._id,
      action: 'document.download',
      targetType: 'DocumentRecord',
      targetId: doc._id,
      metadata: { type: doc.type },
    });

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.label.replace(/"/g, '')}"`);
    res.send(plaintext);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await DocumentRecord.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'NOT_FOUND'));
    }
    if (doc.owner.toString() !== req.user._id.toString()) {
      return next(new AppError(403, 'Access denied', 'FORBIDDEN'));
    }

    const fullPath = path.join(getStorageDir(), doc.storageKey);
    await fs.unlink(fullPath).catch(() => {});
    await doc.deleteOne();

    await AuditLog.create({
      actor: req.user._id,
      action: 'document.delete',
      targetType: 'DocumentRecord',
      targetId: doc._id,
      metadata: { type: doc.type },
    });

    res.json({ message: 'Document deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
