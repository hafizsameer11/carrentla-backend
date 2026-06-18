import { Router } from 'express';

import { prisma } from '../lib/prisma';
import { asyncHandler } from '../middleware/auth';

export const branchesRouter = Router();

branchesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const branches = await prisma.branch.findMany();
    res.json(branches);
  })
);

branchesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const branch = await prisma.branch.findUnique({ where: { id: req.params.id } });
    if (!branch) return res.status(404).json({ error: 'Branch not found' });
    res.json(branch);
  })
);
