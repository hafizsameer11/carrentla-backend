import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { ZodError } from 'zod';

import { env } from './lib/env';
import { accidentsRouter } from './routes/accidents';
import { adminRouter } from './routes/admin';
import { adsRouter } from './routes/ads';
import { authRouter } from './routes/auth';
import { bookingsRouter } from './routes/bookings';
import { branchesRouter } from './routes/branches';
import { brokersRouter } from './routes/brokers';
import { inspectionsRouter } from './routes/inspections';
import { mediaRouter } from './routes/media';
import { paymentsRouter } from './routes/payments';
import { proceduresRouter } from './routes/procedures';
import { reportsRouter } from './routes/reports';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.corsOrigins.includes('*') ? true : env.corsOrigins }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));

app.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.use('/auth', authRouter);
app.use('/brokers', brokersRouter);
app.use('/payments', paymentsRouter);
app.use('/branches', branchesRouter);
app.use('/bookings', bookingsRouter);
app.use('/inspections', inspectionsRouter);
app.use('/media', mediaRouter);
app.use('/accidents', accidentsRouter);
app.use('/procedures', proceduresRouter);
app.use('/reports', reportsRouter);
app.use('/ads', adsRouter);
app.use('/admin', adminRouter);

// 404
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// Centralized error handler
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Validation failed', details: err.flatten() });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(env.port, () => {
  console.log(`Rental Companion API listening on http://localhost:${env.port}`);
});
