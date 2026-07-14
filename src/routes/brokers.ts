import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate, requireAdmin } from '../middleware/auth';

export const brokersRouter = Router();

const validateSchema = z.object({
  code: z.string().regex(/^\d{5}$/, 'Code must be exactly 5 digits'),
});

const brokerSchema = z.object({
  code: z.string().regex(/^\d{5}$/, 'Code must be exactly 5 digits'),
  name: z.string().min(1),
  emailAddress: z.string().email(),
  detailsEmailAddress: z.string().email().optional().or(z.literal('')),
  logoUrl: z.string().url().optional().or(z.literal('')),
  logoWidth: z.coerce.number().int().min(1).max(2000).default(320),
  logoHeight: z.coerce.number().int().min(1).max(2000).default(80),
  active: z.boolean().default(true),
});

brokersRouter.post(
  '/validate',
  asyncHandler(async (req, res) => {
    const { code } = validateSchema.parse(req.body);
    const broker = await prisma.broker.findFirst({
      where: { code, active: true },
    });
    if (!broker) {
      return res.json({ valid: false, error: 'Invalid broker code' });
    }
    res.json({
      valid: true,
      broker: {
        id: broker.id,
        name: broker.name,
        emailAddress: broker.emailAddress,
        detailsEmailAddress: broker.detailsEmailAddress ?? broker.emailAddress,
        banner: {
          imageUrl: broker.logoUrl ?? '',
          width: broker.logoWidth,
          height: broker.logoHeight,
        },
      },
    });
  })
);

// Admin: list all brokers.
brokersRouter.get(
  '/all',
  authenticate,
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const brokers = await prisma.broker.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(brokers);
  })
);

// Admin: create broker.
brokersRouter.post(
  '/',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = brokerSchema.parse(req.body);
    try {
      const broker = await prisma.broker.create({
        data: {
          code: body.code,
          name: body.name,
          emailAddress: body.emailAddress,
          detailsEmailAddress: body.detailsEmailAddress || null,
          logoUrl: body.logoUrl || null,
          logoWidth: body.logoWidth,
          logoHeight: body.logoHeight,
          active: body.active,
        },
      });
      res.status(201).json(broker);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'P2002') {
        return res.status(409).json({ error: 'A broker with this code already exists' });
      }
      throw err;
    }
  })
);

// Admin: update broker.
brokersRouter.put(
  '/:id',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = brokerSchema.partial().parse(req.body);
    try {
      const broker = await prisma.broker.update({
        where: { id: req.params.id },
        data: {
          ...body,
          detailsEmailAddress: body.detailsEmailAddress === '' ? null : body.detailsEmailAddress,
          logoUrl: body.logoUrl === '' ? null : body.logoUrl,
        },
      });
      res.json(broker);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'P2002') {
        return res.status(409).json({ error: 'A broker with this code already exists' });
      }
      throw err;
    }
  })
);

// Admin: delete broker.
brokersRouter.delete(
  '/:id',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    await prisma.broker.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);
