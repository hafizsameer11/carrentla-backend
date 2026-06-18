import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate, requireAdmin } from '../middleware/auth';

export const adsRouter = Router();

const placementMap: Record<string, 'HOME' | 'EVIDENCE' | 'WHAT_TO_DO' | 'RETURN'> = {
  home: 'HOME',
  evidence: 'EVIDENCE',
  'what-to-do': 'WHAT_TO_DO',
  return: 'RETURN',
};

// Public: fetch the active ad for a placement.
adsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const placement = placementMap[String(req.query.placement)];
    if (!placement) return res.json(null);
    const now = new Date();
    const ad = await prisma.adSlot.findFirst({
      where: {
        placement,
        active: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(ad);
  })
);

// Public: record an impression/click.
adsRouter.post(
  '/event',
  asyncHandler(async (req, res) => {
    const { adId, type } = z.object({ adId: z.string(), type: z.enum(['impression', 'click']) }).parse(req.body);
    await prisma.adEvent.create({ data: { adId, type } });
    res.json({ ok: true });
  })
);

// Admin CRUD.
adsRouter.get(
  '/all',
  authenticate,
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const ads = await prisma.adSlot.findMany({ include: { _count: { select: { events: true } } } });
    res.json(ads);
  })
);

const upsertSchema = z.object({
  placement: z.enum(['HOME', 'EVIDENCE', 'WHAT_TO_DO', 'RETURN']),
  title: z.string(),
  subtitle: z.string().optional(),
  imageUrl: z.string().optional(),
  ctaLabel: z.string().optional(),
  targetUrl: z.string().optional(),
  sponsor: z.string().optional(),
  active: z.boolean().default(true),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
});

adsRouter.post(
  '/',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = upsertSchema.parse(req.body);
    const ad = await prisma.adSlot.create({
      data: {
        ...body,
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
      },
    });
    res.json(ad);
  })
);

adsRouter.put(
  '/:id',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = upsertSchema.partial().parse(req.body);
    const ad = await prisma.adSlot.update({
      where: { id: req.params.id },
      data: {
        ...body,
        startsAt: body.startsAt ? new Date(body.startsAt) : undefined,
        endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
      },
    });
    res.json(ad);
  })
);

adsRouter.delete(
  '/:id',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    await prisma.adSlot.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);
