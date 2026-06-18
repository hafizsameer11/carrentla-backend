import { Router } from 'express';

import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate, requireAdmin } from '../middleware/auth';

export const adminRouter = Router();

adminRouter.use(authenticate, requireAdmin);

// Customer records search: by booking ref, registration or customer name.
adminRouter.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const customers = await prisma.customer.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q } },
              { email: { contains: q } },
              { bookings: { some: { reference: { contains: q } } } },
              { inspections: { some: { registration: { contains: q } } } },
            ],
          }
        : undefined,
      include: { _count: { select: { inspections: true, accidents: true } } },
      take: 100,
    });
    res.json(customers);
  })
);

adminRouter.get(
  '/customers/:id',
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        inspections: { include: { media: true }, orderBy: { startedAt: 'desc' } },
        accidents: { orderBy: { submittedAt: 'desc' } },
        procedures: { orderBy: { submittedAt: 'desc' } },
        bookings: { include: { vehicle: true } },
      },
    });
    if (!customer) return res.status(404).json({ error: 'Not found' });
    res.json(customer);
  })
);

// Reporting dashboards.
adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [customers, inspections, collections, returns, accidents, procedures, mediaCount] = await Promise.all([
      prisma.customer.count(),
      prisma.inspectionSession.count(),
      prisma.inspectionSession.count({ where: { type: 'COLLECTION' } }),
      prisma.inspectionSession.count({ where: { type: 'RETURN' } }),
      prisma.accidentReport.count(),
      prisma.procedureSubmission.count(),
      prisma.media.count(),
    ]);

    const procedureUsage = await prisma.procedureSubmission.groupBy({
      by: ['procedureTitle'],
      _count: { _all: true },
    });

    const adEvents = await prisma.adEvent.groupBy({
      by: ['type'],
      _count: { _all: true },
    });

    res.json({
      customers,
      inspections,
      collections,
      returns,
      accidents,
      procedures,
      mediaCount,
      procedureUsage: procedureUsage.map((p) => ({ title: p.procedureTitle, count: p._count._all })),
      adEvents: adEvents.map((a) => ({ type: a.type, count: a._count._all })),
    });
  })
);
