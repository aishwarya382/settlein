import mongoose from 'mongoose';

const buddyRequestSchema = new mongoose.Schema(
  {
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending',
    },
    message: { type: String, maxlength: 300, default: '' },
  },
  { timestamps: true }
);

buddyRequestSchema.index({ fromUser: 1, toUser: 1 }, { unique: true });

export const BuddyRequest = mongoose.model('BuddyRequest', buddyRequestSchema);
