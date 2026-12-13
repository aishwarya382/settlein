import mongoose from 'mongoose';

const userPhraseProgressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    phrase: { type: mongoose.Schema.Types.ObjectId, ref: 'PhraseCard', required: true },
    repetitions: { type: Number, default: 0 },
    intervalDays: { type: Number, default: 0 },
    easeFactor: { type: Number, default: 2.5 },
    nextReviewAt: { type: Date, default: () => new Date(), index: true },
    lastQuality: { type: Number, min: 0, max: 5, default: 3 },
  },
  { timestamps: true }
);

userPhraseProgressSchema.index({ user: 1, phrase: 1 }, { unique: true });

export const UserPhraseProgress = mongoose.model('UserPhraseProgress', userPhraseProgressSchema);
