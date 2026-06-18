import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../lib/prisma';
import { presignUpload } from '../lib/storage';
import { asyncHandler, authenticate } from '../middleware/auth';

export const mediaRouter = Router();

mediaRouter.use(authenticate);

const presignSchema = z.object({
  sessionId: z.string(),
  mediaId: z.string(),
  kind: z.string(),
  angle: z.string(),
  contentType: z.string().optional(),
});

mediaRouter.post(
  '/presign',
  asyncHandler(async (req, res) => {
    const body = presignSchema.parse(req.body);
    const result = await presignUpload({
      sessionId: body.sessionId,
      mediaId: body.mediaId,
      kind: body.kind.toUpperCase(),
      contentType: body.contentType,
    });
    res.json(result);
  })
);

const confirmSchema = z.object({
  sessionId: z.string(),
  mediaId: z.string(),
  remoteUrl: z.string(),
  thumbnailUrl: z.string().optional(),
  metadata: z.object({
    timestamp: z.string(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    bookingRef: z.string().optional(),
    vehicleReg: z.string().optional(),
    customerId: z.string().optional(),
    angle: z.string().optional(),
    kind: z.string().optional(),
    durationSeconds: z.number().optional(),
  }),
});

mediaRouter.post(
  '/confirm',
  asyncHandler(async (req, res) => {
    const body = confirmSchema.parse(req.body);
    const media = await prisma.media.upsert({
      where: { id: body.mediaId },
      create: {
        id: body.mediaId,
        sessionId: body.sessionId,
        kind: (body.metadata.kind?.toUpperCase() as 'PHOTO' | 'VIDEO') ?? 'PHOTO',
        angle: body.metadata.angle ?? 'additional',
        remoteUrl: body.remoteUrl,
        thumbnailUrl: body.thumbnailUrl,
        timestamp: new Date(body.metadata.timestamp),
        latitude: body.metadata.latitude,
        longitude: body.metadata.longitude,
        bookingRef: body.metadata.bookingRef,
        vehicleReg: body.metadata.vehicleReg,
        customerId: body.metadata.customerId,
        durationSeconds: body.metadata.durationSeconds,
      },
      update: { remoteUrl: body.remoteUrl, thumbnailUrl: body.thumbnailUrl },
    });
    res.json(media);
  })
);
