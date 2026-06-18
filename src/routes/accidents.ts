import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate } from '../middleware/auth';

export const accidentsRouter = Router();

accidentsRouter.use(authenticate);

const createSchema = z.object({
  reference: z.string(),
  form: z.record(z.any()),
  media: z.array(z.any()).default([]),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locationLabel: z.string().optional(),
  startedAt: z.string(),
  submittedAt: z.string(),
});

accidentsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const report = await prisma.accidentReport.create({
      data: {
        reference: body.reference,
        customerId: req.user!.sub,
        form: body.form,
        media: body.media,
        latitude: body.latitude,
        longitude: body.longitude,
        locationLabel: body.locationLabel,
        startedAt: new Date(body.startedAt),
        submittedAt: new Date(body.submittedAt),
      },
    });
    res.json(report);
  })
);

accidentsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const reports = await prisma.accidentReport.findMany({
      where: { customerId: req.user!.sub },
      orderBy: { submittedAt: 'desc' },
    });
    res.json(reports);
  })
);
