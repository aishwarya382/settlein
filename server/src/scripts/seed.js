import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ChecklistTemplate } from '../models/ChecklistTemplate.js';
import { PhraseCard } from '../models/PhraseCard.js';
import { Area } from '../models/Area.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../../data');

async function seed() {
  await mongoose.connect(env.MONGODB_URI);

  const templatesJson = JSON.parse(fs.readFileSync(path.join(dataDir, 'checklistTemplates.json'), 'utf-8'));
  for (const tpl of templatesJson.templates) {
    await ChecklistTemplate.findOneAndUpdate({ key: tpl.key }, tpl, { upsert: true });
  }

  const phrasesJson = JSON.parse(fs.readFileSync(path.join(dataDir, 'phrases.json'), 'utf-8'));
  if ((await PhraseCard.countDocuments()) === 0) {
    await PhraseCard.insertMany(phrasesJson);
  }

  const areasJson = JSON.parse(fs.readFileSync(path.join(dataDir, 'areas.json'), 'utf-8'));
  if ((await Area.countDocuments()) === 0) {
    await Area.insertMany(areasJson);
  }

  console.log('Seeded checklist templates, phrases, and areas.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
