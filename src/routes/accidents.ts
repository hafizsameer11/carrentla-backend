import { Router } from 'express';
import { z } from 'zod';

import { sendBrokerReportEmail } from '../lib/mail';
import { prisma } from '../lib/prisma';
import { formatAccidentReportEmail } from '../lib/reportEmail';
import { verifyPaymentIntent } from '../lib/stripe';
import { asyncHandler, authenticate, optionalAuthenticate } from '../middleware/auth';

export const accidentsRouter = Router();

const createSchema = z.object({
  reference: z.string(),
  form: z.record(z.any()),
  media: z.array(z.any()).default([]),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locationLabel: z.string().optional(),
  startedAt: z.string(),
  submittedAt: z.string(),
  brokerId: z.string().optional(),
  paymentIntentId: z.string().optional(),
  renterFirstName: z.string().optional(),
  renterLastName: z.string().optional(),
  reservationRef: z.string().optional(),
});

accidentsRouter.post(
  '/',
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);

    if (body.paymentIntentId) {
      const paid = await verifyPaymentIntent(body.paymentIntentId);
      if (!paid) return res.status(402).json({ error: 'Payment not completed' });
    }

    const report = await prisma.accidentReport.create({
      data: {
        reference: body.reference,
        customerId: req.user?.sub,
        form: body.form,
        media: body.media,
        latitude: body.latitude,
        longitude: body.longitude,
        locationLabel: body.locationLabel,
        startedAt: new Date(body.startedAt),
        submittedAt: new Date(body.submittedAt),
      },
    });

    if (body.brokerId) {
      const broker = await prisma.broker.findUnique({ where: { id: body.brokerId } });
      if (broker) {
        const { subject, text } = formatAccidentReportEmail({
          reference: body.reference,
          reservationRef: body.reservationRef ?? String(body.form.bookingRef ?? '—'),
          renterFirstName: body.renterFirstName ?? String(body.form.driverName ?? ''),
          renterLastName: body.renterLastName ?? '',
          form: body.form as Record<string, unknown>,
          mediaCount: body.media.length,
          submittedAt: body.submittedAt,
        });
        await sendBrokerReportEmail({
          to: broker.emailAddress,
          cc: broker.detailsEmailAddress ?? undefined,
          subject,
          text,
        });
      }
    }

    res.json({ ...report, emailed: Boolean(body.brokerId) });
  })
);

accidentsRouter.use(authenticate);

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
