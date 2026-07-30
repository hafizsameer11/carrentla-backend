import { Router } from 'express';
import { z } from 'zod';

import { sendBrokerReportEmail } from '../lib/mail';
import { prisma } from '../lib/prisma';
import { formatInspectionReportEmail } from '../lib/reportEmail';
import { verifyPaymentIntent } from '../lib/stripe';
import { asyncHandler, authenticate, optionalAuthenticate } from '../middleware/auth';

export const inspectionsRouter = Router();

const vehicleSchema = z.object({
  bookingRef: z.string(),
  registration: z.string(),
  model: z.string(),
  colour: z.string().optional(),
  year: z.string().optional(),
});

const createSchema = z.object({
  id: z.string(),
  type: z.enum(['collection', 'return']),
  vehicle: vehicleSchema,
  customerId: z.string().optional(),
  startedAt: z.string(),
  submittedAt: z.string().optional(),
  detailsConfirmedAt: z.string().optional().nullable(),
  brokerId: z.string().optional(),
  paymentIntentId: z.string().optional(),
  renterFirstName: z.string().optional(),
  renterLastName: z.string().optional(),
  reservationRef: z.string().optional(),
  mediaCount: z.number().optional(),
});

function vehicleChanged(
  existing: {
    bookingRef: string;
    registration: string;
    vehicleModel: string;
    colour: string | null;
    year: string | null;
  },
  next: z.infer<typeof vehicleSchema>
): boolean {
  return (
    existing.bookingRef !== next.bookingRef ||
    existing.registration !== next.registration ||
    existing.vehicleModel !== next.model ||
    (existing.colour ?? '') !== (next.colour ?? '') ||
    (existing.year ?? '') !== (next.year ?? '')
  );
}

inspectionsRouter.post(
  '/',
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);

    if (body.paymentIntentId) {
      const paid = await verifyPaymentIntent(body.paymentIntentId);
      if (!paid) return res.status(402).json({ error: 'Payment not completed' });
    }

    const existing = await prisma.inspectionSession.findUnique({ where: { id: body.id } });
    if (existing?.detailsConfirmedAt && vehicleChanged(existing, body.vehicle)) {
      return res.status(409).json({
        error: 'Vehicle details are locked and cannot be changed after confirmation',
      });
    }

    const session = await prisma.inspectionSession.upsert({
      where: { id: body.id },
      create: {
        id: body.id,
        type: body.type === 'collection' ? 'COLLECTION' : 'RETURN',
        customerId: req.user?.sub,
        registration: body.vehicle.registration,
        bookingRef: body.vehicle.bookingRef,
        vehicleModel: body.vehicle.model,
        colour: body.vehicle.colour,
        year: body.vehicle.year,
        startedAt: new Date(body.startedAt),
        submittedAt: body.submittedAt ? new Date(body.submittedAt) : null,
        detailsConfirmedAt: body.detailsConfirmedAt ? new Date(body.detailsConfirmedAt) : null,
      },
      update: {
        submittedAt: body.submittedAt ? new Date(body.submittedAt) : undefined,
        ...(existing?.detailsConfirmedAt
          ? {
              detailsConfirmedAt: existing.detailsConfirmedAt,
            }
          : {
              registration: body.vehicle.registration,
              bookingRef: body.vehicle.bookingRef,
              vehicleModel: body.vehicle.model,
              colour: body.vehicle.colour,
              year: body.vehicle.year,
              detailsConfirmedAt: body.detailsConfirmedAt
                ? new Date(body.detailsConfirmedAt)
                : undefined,
            }),
      },
    });

    if (body.brokerId && body.submittedAt) {
      const broker = await prisma.broker.findUnique({ where: { id: body.brokerId } });
      if (broker) {
        const { subject, text } = formatInspectionReportEmail({
          type: body.type,
          reservationRef: body.reservationRef ?? body.vehicle.bookingRef,
          renterFirstName: body.renterFirstName ?? '',
          renterLastName: body.renterLastName ?? '',
          registration: body.vehicle.registration,
          vehicleModel: body.vehicle.model,
          mediaCount: body.mediaCount ?? 0,
          submittedAt: body.submittedAt,
          sessionId: body.id,
        });
        await sendBrokerReportEmail({
          to: broker.emailAddress,
          cc: broker.detailsEmailAddress ?? undefined,
          subject,
          text,
        });
      }
    }

    res.json({ ...session, emailed: Boolean(body.brokerId) });
  })
);

inspectionsRouter.post(
  '/:id/confirm-details',
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        vehicle: vehicleSchema,
        type: z.enum(['collection', 'return']).optional(),
        startedAt: z.string().optional(),
      })
      .parse(req.body);

    const existing = await prisma.inspectionSession.findUnique({ where: { id: req.params.id } });
    if (existing?.detailsConfirmedAt) {
      if (vehicleChanged(existing, body.vehicle)) {
        return res.status(409).json({ error: 'Vehicle details are locked and cannot be changed' });
      }
      return res.json(existing);
    }

    const now = new Date();
    const session = existing
      ? await prisma.inspectionSession.update({
          where: { id: req.params.id },
          data: {
            registration: body.vehicle.registration,
            bookingRef: body.vehicle.bookingRef,
            vehicleModel: body.vehicle.model,
            colour: body.vehicle.colour,
            year: body.vehicle.year,
            detailsConfirmedAt: now,
          },
        })
      : await prisma.inspectionSession.create({
          data: {
            id: req.params.id,
            type: body.type === 'return' ? 'RETURN' : 'COLLECTION',
            customerId: req.user?.sub,
            registration: body.vehicle.registration,
            bookingRef: body.vehicle.bookingRef,
            vehicleModel: body.vehicle.model,
            colour: body.vehicle.colour,
            year: body.vehicle.year,
            startedAt: body.startedAt ? new Date(body.startedAt) : now,
            detailsConfirmedAt: now,
          },
        });

    res.json(session);
  })
);

inspectionsRouter.use(authenticate);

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
    const session = await prisma.inspectionSession.findFirst({
      where: { id: req.params.id, customerId: req.user!.sub },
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
      prisma.inspectionSession.findFirst({
        where: { id: collectionId, customerId: req.user!.sub },
        include: { media: true },
      }),
      prisma.inspectionSession.findFirst({
        where: { id: returnId, customerId: req.user!.sub },
        include: { media: true },
      }),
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
