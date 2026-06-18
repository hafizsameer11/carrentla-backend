import { Router } from 'express';

import { presignDownload } from '../lib/storage';
import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate } from '../middleware/auth';

export const reportsRouter = Router();

reportsRouter.use(authenticate);

/**
 * Return a JSON report payload for an inspection, including presigned media
 * download URLs. The mobile/admin clients render this into a PDF.
 */
reportsRouter.get(
  '/inspection/:id',
  asyncHandler(async (req, res) => {
    const session = await prisma.inspectionSession.findUnique({
      where: { id: req.params.id },
      include: { media: true },
    });
    if (!session) return res.status(404).json({ error: 'Not found' });

    const media = await Promise.all(
      session.media.map(async (m) => ({
        ...m,
        downloadUrl: m.remoteUrl ? await presignDownload(m.remoteUrl) : null,
      }))
    );

    res.json({ session: { ...session, media } });
  })
);
