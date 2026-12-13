import mongoose from 'mongoose';

const voteSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    value: { type: Number, enum: [-1, 1], required: true },
    weight: { type: Number, default: 1 },
  },
  { _id: false }
);

const reportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, maxlength: 200 },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

const tipSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    city: { type: String, required: true, trim: true, index: true },
    type: {
      type: String,
      enum: ['rental_scam', 'broker', 'auto_fare', 'tip'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'flagged'],
      default: 'pending',
      index: true,
    },
    votes: { type: [voteSchema], default: [] },
    score: { type: Number, default: 0 },
    reports: { type: [reportSchema], default: [] },
    moderation: {
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedAt: { type: Date, default: null },
      note: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

export const Tip = mongoose.model('Tip', tipSchema);
