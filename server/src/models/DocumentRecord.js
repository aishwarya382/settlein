import mongoose from 'mongoose';

const documentRecordSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    type: {
      type: String,
      enum: ['aadhaar', 'pan', 'rental_agreement', 'rc_book', 'driving_licence', 'gas_voucher', 'other'],
      required: true,
    },
    storageKey: { type: String, required: true, unique: true },
    crypto: {
      wrappedDek: { type: String, required: true },
      iv: { type: String, required: true },
      authTag: { type: String, required: true },
      algo: { type: String, default: 'aes-256-gcm' },
      kekVersion: { type: Number, default: 1 },
    },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    expiresAt: { type: Date, default: null, index: true },
    remindersSent: { type: [Number], default: [] },
  },
  { timestamps: true }
);

export const DocumentRecord = mongoose.model('DocumentRecord', documentRecordSchema);
