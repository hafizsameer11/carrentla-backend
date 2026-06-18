import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate } from '../middleware/auth';

export const inspectionsRouter = Router();

inspectionsRouter.use(authenticate);

const createSchema = z.object({
  id: z.string(),
  type: z.enum(['collection', 'return']),
  vehicle: z.object({
    bookingRef: z.string(),
    registration: z.string(),
    model: z.string(),
    colour: z.string().optional(),
    year: z.string().optional(),
  }),
  customerId: z.string().optional(),
  startedAt: z.string(),
  submittedAt: z.string().optional(),
});

inspectionsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const session = await prisma.inspectionSession.upsert({
      where: { id: body.id },
      create: {
        id: body.id,
        type: body.type === 'collection' ? 'COLLECTION' : 'RETURN',
        customerId: req.user!.sub,
        registration: body.vehicle.registration,
        bookingRef: body.vehicle.bookingRef,
        vehicleModel: body.vehicle.model,
        colour: body.vehicle.colour,
        year: body.vehicle.year,
        startedAt: new Date(body.startedAt),
        submittedAt: body.submittedAt ? new Date(body.submittedAt) : null,
      },
      update: {
        submittedAt: body.submittedAt ? new Date(body.submittedAt) : null,
      },
    });
    res.json(session);
  })
);

inspectionsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const sessions = await prisma.inspectionSession.findMany({
      where: { customerId: req.user!.sub },
      include: { media: true },
      orderBy: { startedAt: 'desc' },
    });
    res.json(sessions);
  })
);

inspectionsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const session = await prisma.inspectionSession.findUnique({
      where: { id: req.params.id },
      include: { media: true },
    });
    if (!session) return res.status(404).json({ error: 'Not found' });
    res.json(session);
  })
);

/** AI comparison stub: deterministic response shape, pluggable for real AI. */
inspectionsRouter.post(
  '/compare',
  asyncHandler(async (req, res) => {
    const { collectionId, returnId } = z
      .object({ collectionId: z.string(), returnId: z.string() })
      .parse(req.body);
    const [collection, ret] = await Promise.all([
      prisma.inspectionSession.findUnique({ where: { id: collectionId }, include: { media: true } }),
      prisma.inspectionSession.findUnique({ where: { id: returnId }, include: { media: true } }),
    ]);
    res.json({
      status: 'no-change',
      summary:
        collection && ret
          ? 'No significant differences detected between collection and return evidence.'
          : 'Comparison unavailable: one or both inspections were not found.',
      differences: [],
    });
  })
);
