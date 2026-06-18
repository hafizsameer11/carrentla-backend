import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate, requireAdmin } from '../middleware/auth';

export const proceduresRouter = Router();

/**
 * Serve all active procedure definitions as a single XML document, matching the
 * format the mobile app's procedure engine parses. Public (no auth) so guidance
 * is always available.
 */
proceduresRouter.get(
  '/xml',
  asyncHandler(async (_req, res) => {
    const defs = await prisma.procedureDefinition.findMany({ where: { active: true } });
    const inner = defs.map((d) => d.xml).join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<procedures>\n${inner}\n</procedures>`);
  })
);

proceduresRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const defs = await prisma.procedureDefinition.findMany({ orderBy: { updatedAt: 'desc' } });
    res.json(defs);
  })
);

const submitSchema = z.object({
  id: z.string(),
  procedureId: z.string(),
  procedureTitle: z.string(),
  results: z.array(z.any()).default([]),
  media: z.array(z.any()).default([]),
  vehicleReg: z.string().optional(),
  bookingRef: z.string().optional(),
  startedAt: z.string(),
  submittedAt: z.string(),
});

proceduresRouter.post(
  '/submit',
  authenticate,
  asyncHandler(async (req, res) => {
    const body = submitSchema.parse(req.body);
    const submission = await prisma.procedureSubmission.create({
      data: {
        procedureId: body.procedureId,
        procedureTitle: body.procedureTitle,
        customerId: req.user!.sub,
        vehicleReg: body.vehicleReg,
        bookingRef: body.bookingRef,
        results: body.results,
        media: body.media,
        startedAt: new Date(body.startedAt),
        submittedAt: new Date(body.submittedAt),
      },
    });
    res.json(submission);
  })
);

// Admin: create / update procedure XML definitions.
const upsertSchema = z.object({
  procId: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  icon: z.string().optional(),
  xml: z.string(),
  active: z.boolean().default(true),
});

proceduresRouter.put(
  '/:procId',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = upsertSchema.parse({ ...req.body, procId: req.params.procId });
    const def = await prisma.procedureDefinition.upsert({
      where: { procId: body.procId },
      create: body,
      update: body,
    });
    res.json(def);
  })
);
