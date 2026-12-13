import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import checklistRoutes from './routes/checklists.js';
import documentRoutes from './routes/documents.js';
import phraseRoutes from './routes/phrases.js';
import areaRoutes from './routes/areas.js';
import tipRoutes from './routes/tips.js';
import buddyRoutes from './routes/buddies.js';
import assistantRoutes from './routes/assistant.js';
import transportRoutes from './routes/transport.js';
import costPlannerRoutes from './routes/costPlanner.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  if (env.NODE_ENV !== 'test') {
    app.use(
      '/api/auth',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 100,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'settlein-server' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/checklists', checklistRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/phrases', phraseRoutes);
  app.use('/api/areas', areaRoutes);
  app.use('/api/tips', tipRoutes);
  app.use('/api/buddies', buddyRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/transport', transportRoutes);
  app.use('/api/cost-planner', costPlannerRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
