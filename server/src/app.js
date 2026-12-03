import cors from 'cors';
import express from 'express';
import authRouter from '../routes/auth.js';
import batchesRouter from '../routes/batches.js';
import dashboardRouter from '../routes/dashboard.js';
import medicinesRouter from '../routes/medicines.js';
import reportsRouter from '../routes/reports.js';
import settingsRouter from '../routes/settings.js';
import { getDatabaseStatus } from './config/db.js';
import { env } from './config/env.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'medstock-server',
      database: getDatabaseStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/medicines', medicinesRouter);
  app.use('/api', batchesRouter);

  app.use((_req, res) => {
    res.status(404).json({
      status: 404,
      error: 'Not Found',
      message: 'Route not found',
      fieldErrors: {},
    });
  });

  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Invalid JSON payload',
        fieldErrors: {},
      });
    }
    if (err?.name === 'ValidationError') {
      const fieldErrors = {};
      for (const [key, val] of Object.entries(err.errors || {})) {
        fieldErrors[key] = val.message;
      }
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors,
      });
    }
    if (err?.code === 11000) {
      return res.status(409).json({
        status: 409,
        error: 'Conflict',
        message: 'Duplicate record',
        fieldErrors: {},
      });
    }
    console.error('Unhandled server error:', err.message);
    return res.status(500).json({
      status: 500,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred',
      fieldErrors: {},
    });
  });

  return app;
}
