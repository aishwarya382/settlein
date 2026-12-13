import mongoose from 'mongoose';

const checklistTemplateSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    title: {
      en: { type: String, required: true },
      hi: { type: String, default: '' },
      kn: { type: String, default: '' },
    },
    category: { type: String, required: true },
    officialLink: { type: String, default: '' },
    requiredDocs: { type: [String], default: [] },
    steps: { type: [String], default: [] },
    defaultDeadlineDays: { type: Number, required: true, default: 30 },
    dependsOn: { type: [String], default: [] },
    rules: {
      appliesWhen: { type: mongoose.Schema.Types.Mixed, default: {} },
      stateOverrides: { type: mongoose.Schema.Types.Mixed, default: {} },
      pairOverrides: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
  },
  { timestamps: true }
);

export const ChecklistTemplate = mongoose.model('ChecklistTemplate', checklistTemplateSchema);
