import mongoose from 'mongoose';

const phraseCardSchema = new mongoose.Schema(
  {
    language: { type: String, enum: ['kn', 'hi'], required: true, index: true },
    category: {
      type: String,
      enum: ['auto', 'bargaining', 'directions', 'food', 'emergency', 'housing'],
      required: true,
      index: true,
    },
    english: { type: String, required: true, trim: true },
    native: { type: String, required: true, trim: true },
    transliteration: { type: String, required: true, trim: true },
    audioUrl: { type: String, default: '' },
    difficulty: { type: Number, min: 1, max: 3, default: 1 },
  },
  { timestamps: true }
);

export const PhraseCard = mongoose.model('PhraseCard', phraseCardSchema);
