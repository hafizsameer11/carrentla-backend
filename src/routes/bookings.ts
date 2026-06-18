import { Router } from 'express';

import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate } from '../middleware/auth';

export const bookingsRouter = Router();

bookingsRouter.use(authenticate);

bookingsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      where: { customerId: req.user!.sub },
      include: { vehicle: true, branch: true },
      orderBy: { startDate: 'desc' },
    });
    res.json(bookings);
  })
);

bookingsRouter.get(
  '/:reference',
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({
      where: { reference: req.params.reference },
      include: { vehicle: true, branch: true, customer: true },
    });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    res.json(booking);
  })
);
