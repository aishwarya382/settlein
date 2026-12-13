import mongoose from 'mongoose';

const buddyProfileSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    bio: { type: String, maxlength: 500, default: '' },
    interests: { type: [String], default: [] },
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { _id: false }
);

const notificationPrefsSchema = new mongoose.Schema(
  {
    emailReminders: { type: Boolean, default: true },
    checklistAlerts: { type: Boolean, default: true },
    communityReplies: { type: Boolean, default: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['user', 'moderator', 'admin'],
      default: 'user',
    },
    homeState: { type: String, trim: true, default: '' },
    currentState: { type: String, trim: true, default: '' },
    currentCity: { type: String, trim: true, default: '' },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi', 'kn', 'ta', 'te', 'mr'],
      default: 'en',
    },
    moveDate: { type: Date, default: null },
    buddyProfile: { type: buddyProfileSchema, default: () => ({}) },
    notificationPrefs: { type: notificationPrefsSchema, default: () => ({}) },
    trustScore: { type: Number, default: 10, min: 0, max: 100 },
    refreshTokens: { type: [String], default: [], select: false },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    homeState: this.homeState,
    currentState: this.currentState,
    currentCity: this.currentCity,
    preferredLanguage: this.preferredLanguage,
    moveDate: this.moveDate,
    buddyProfile: this.buddyProfile,
    notificationPrefs: this.notificationPrefs,
    trustScore: this.trustScore,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
