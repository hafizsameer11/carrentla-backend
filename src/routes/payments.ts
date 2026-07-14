import { Router } from 'express';
import { z } from 'zod';

import { createPaymentIntent } from '../lib/stripe';
import { asyncHandler } from '../middleware/auth';

export const paymentsRouter = Router();

const createIntentSchema = z.object({
  flowType: z.enum(['collection', 'return', 'accident']),
  brokerCode: z.string().regex(/^\d{5}$/),
  reservationRef: z.string().min(1),
});

paymentsRouter.post(
  '/create-intent',
  asyncHandler(async (req, res) => {
    const body = createIntentSchema.parse(req.body);
    const result = await createPaymentIntent(body);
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
