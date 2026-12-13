import mongoose from 'mongoose';

const checklistItemSchema = new mongoose.Schema(
  {
    templateKey: { type: String, required: true },
    title: { type: mongoose.Schema.Types.Mixed, required: true },
    category: { type: String, default: 'general' },
    officialLink: { type: String, default: '' },
    requiredDocs: { type: [String], default: [] },
    steps: { type: [String], default: [] },
    dependsOn: { type: [String], default: [] },
    deadline: { type: Date, required: true },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'done', 'skipped'],
      default: 'todo',
    },
    notes: { type: String, maxlength: 1000, default: '' },
    linkedDocs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'DocumentRecord' }],
  },
  { _id: false }
);

const userChecklistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fromState: { type: String, required: true, trim: true },
    toState: { type: String, required: true, trim: true },
    moveDate: { type: Date, required: true },
    facts: { type: mongoose.Schema.Types.Mixed, default: {} },
    items: { type: [checklistItemSchema], default: [] },
    generatedFromRulesVersion: { type: String, required: true, default: '1.0.0' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const UserChecklist = mongoose.model('UserChecklist', userChecklistSchema);
