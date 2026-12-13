import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { attachSocketServer } from './services/socketServer.js';
import { ChecklistTemplate } from './models/ChecklistTemplate.js';
import { PhraseCard } from './models/PhraseCard.js';
import { Area } from './models/Area.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function seedIfEmpty() {
  const dataDir = path.resolve(__dirname, '../data');
  if ((await ChecklistTemplate.countDocuments()) === 0) {
    const tpls = JSON.parse(fs.readFileSync(path.join(dataDir, 'checklistTemplates.json'), 'utf-8'));
    await ChecklistTemplate.insertMany(tpls.templates);
  }
  if ((await PhraseCard.countDocuments()) === 0) {
    const phrases = JSON.parse(fs.readFileSync(path.join(dataDir, 'phrases.json'), 'utf-8'));
    await PhraseCard.insertMany(phrases);
  }
  if ((await Area.countDocuments()) === 0) {
    const areas = JSON.parse(fs.readFileSync(path.join(dataDir, 'areas.json'), 'utf-8'));
    await Area.insertMany(areas);
  }
}

async function start() {
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB connected (db: "${mongoose.connection.name}")`);
    await seedIfEmpty();
  } catch (err) {
    console.error('Failed to connect to MongoDB Atlas:', err.message);
    process.exit(1);
  }

  const app = createApp();
  const server = http.createServer(app);
  attachSocketServer(server);
  server.listen(env.PORT, () => {
    console.log(`SettleIn server listening on http://localhost:${env.PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
