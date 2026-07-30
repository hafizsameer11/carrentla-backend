import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../lib/prisma';
import {
  createPaymentIntent,
  createSetupIntent,
  detachPaymentMethod,
  ensureStripeCustomer,
  listPaymentMethods,
  setDefaultPaymentMethod,
} from '../lib/stripe';
import { asyncHandler, authenticate, optionalAuthenticate } from '../middleware/auth';

export const paymentsRouter = Router();

const createIntentSchema = z.object({
  flowType: z.enum(['collection', 'return', 'accident']),
  brokerCode: z.string().regex(/^\d{5}$/),
  reservationRef: z.string().min(1),
});

paymentsRouter.post(
  '/create-intent',
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const body = createIntentSchema.parse(req.body);

    let stripeCustomerId: string | null = null;
    if (req.user?.role === 'CUSTOMER') {
      const customer = await prisma.customer.findUnique({ where: { id: req.user.sub } });
      if (customer) {
        stripeCustomerId = await ensureStripeCustomer({
          customerId: customer.id,
          email: customer.email,
          name: customer.name,
        });
      }
    }

    const result = await createPaymentIntent({
      ...body,
      stripeCustomerId,
    });
    if (!result) {
      return res.status(503).json({
        error: 'Payment service unavailable',
        devMode: true,
        paymentIntentId: `dev_${Date.now()}`,
        clientSecret: null,
      });
    }
    res.json(result);
  })
);

paymentsRouter.get(
  '/methods',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user?.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access required' });
    const customer = await prisma.customer.findUnique({ where: { id: req.user.sub } });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const stripeCustomerId = await ensureStripeCustomer({
      customerId: customer.id,
      email: customer.email,
      name: customer.name,
    });
    if (!stripeCustomerId) {
      return res.json({ methods: [], devMode: true });
    }
    const methods = await listPaymentMethods(stripeCustomerId);
    res.json({ methods });
  })
);

paymentsRouter.post(
  '/setup-intent',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user?.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access required' });
    const customer = await prisma.customer.findUnique({ where: { id: req.user.sub } });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const stripeCustomerId = await ensureStripeCustomer({
      customerId: customer.id,
      email: customer.email,
      name: customer.name,
    });
    if (!stripeCustomerId) {
      return res.status(503).json({
        error: 'Payment service unavailable',
        devMode: true,
        clientSecret: null,
      });
    }

    const result = await createSetupIntent(stripeCustomerId);
    if (!result) return res.status(503).json({ error: 'Could not create setup intent' });
    res.json(result);
  })
);

paymentsRouter.put(
  '/methods/:id/default',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user?.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access required' });
    const customer = await prisma.customer.findUnique({ where: { id: req.user.sub } });
    if (!customer?.stripeCustomerId) return res.status(404).json({ error: 'No payment profile' });

    await setDefaultPaymentMethod(customer.stripeCustomerId, req.params.id);
    const methods = await listPaymentMethods(customer.stripeCustomerId);
    res.json({ methods });
  })
);

paymentsRouter.delete(
  '/methods/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user?.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access required' });
    const customer = await prisma.customer.findUnique({ where: { id: req.user.sub } });
    if (!customer?.stripeCustomerId) return res.status(404).json({ error: 'No payment profile' });

    await detachPaymentMethod(customer.stripeCustomerId, req.params.id);
    const methods = await listPaymentMethods(customer.stripeCustomerId);
    res.json({ methods });
  })
);
