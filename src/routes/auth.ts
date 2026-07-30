import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';

import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { asyncHandler, authenticate } from '../middleware/auth';

export const authRouter = Router();

// In-memory OTP store (use Redis in production). Keyed by email.
const otpStore = new Map<string, { code: string; expiresAt: number }>();

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function publicCustomer(c: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  licenceNumber: string | null;
  memberSince: Date;
}) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone ?? '',
    licenceNumber: c.licenceNumber ?? undefined,
    memberSince: c.memberSince.toISOString(),
  };
}

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
});

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const existing = await prisma.customer.findUnique({ where: { email: body.email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });
    const passwordHash = await bcrypt.hash(body.password, 10);
    const customer = await prisma.customer.create({
      data: { name: body.name, email: body.email, phone: body.phone, passwordHash },
    });
    const payload = { sub: customer.id, role: 'CUSTOMER' as const, email: customer.email };
    res.json({
      token: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
      customer: publicCustomer(customer),
    });
  })
);

const loginSchema = z.object({ email: z.string().email(), password: z.string() });

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const customer = await prisma.customer.findUnique({ where: { email: body.email } });
    if (!customer || !(await bcrypt.compare(body.password, customer.passwordHash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const payload = { sub: customer.id, role: 'CUSTOMER' as const, email: customer.email };
    res.json({
      token: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
      customer: publicCustomer(customer),
    });
  })
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user?.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access required' });
    const customer = await prisma.customer.findUnique({ where: { id: req.user.sub } });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json(publicCustomer(customer));
  })
);

const updateProfileSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional().nullable(),
  licenceNumber: z.string().optional().nullable(),
});

authRouter.put(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user?.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access required' });
    const body = updateProfileSchema.parse(req.body);
    const email = body.email.trim().toLowerCase();

    const existing = await prisma.customer.findUnique({ where: { email } });
    if (existing && existing.id !== req.user.sub) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const customer = await prisma.customer.update({
      where: { id: req.user.sub },
      data: {
        name: body.name.trim(),
        email,
        phone: body.phone?.trim() || null,
        licenceNumber: body.licenceNumber?.trim() || null,
      },
    });
    res.json(publicCustomer(customer));
  })
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string() }).parse(req.body);
    try {
      const decoded = verifyRefreshToken(refreshToken);
      const payload = { sub: decoded.sub, role: decoded.role, email: decoded.email };
      res.json({ token: signAccessToken(payload), refreshToken: signRefreshToken(payload) });
    } catch {
      res.status(401).json({ error: 'Invalid refresh token' });
    }
  })
);

authRouter.post(
  '/otp/request',
  asyncHandler(async (req, res) => {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const code = generateOtp();
    otpStore.set(email, { code, expiresAt: Date.now() + 10 * 60 * 1000 });
    // TODO: send via SMTP. For now log it (visible in server console).
    console.log(`[OTP] ${email} -> ${code}`);
    res.json({ ok: true });
  })
);

authRouter.post(
  '/otp/verify',
  asyncHandler(async (req, res) => {
    const { email, code } = z.object({ email: z.string().email(), code: z.string() }).parse(req.body);
    const entry = otpStore.get(email);
    const valid = !!entry && entry.code === code && entry.expiresAt > Date.now();
    res.json({ valid });
  })
);

authRouter.post(
  '/password/reset',
  asyncHandler(async (req, res) => {
    const { email, code, password } = z
      .object({ email: z.string().email(), code: z.string(), password: z.string().min(8) })
      .parse(req.body);
    const entry = otpStore.get(email);
    if (!entry || entry.code !== code || entry.expiresAt < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired code' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.customer.update({ where: { email }, data: { passwordHash } });
    otpStore.delete(email);
    res.json({ ok: true });
  })
);

const adminLoginSchema = z.object({ email: z.string().email(), password: z.string() });

authRouter.post(
  '/admin/login',
  asyncHandler(async (req, res) => {
    const body = adminLoginSchema.parse(req.body);
    const admin = await prisma.adminUser.findUnique({ where: { email: body.email } });
    if (!admin || !(await bcrypt.compare(body.password, admin.passwordHash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const payload = { sub: admin.id, role: 'ADMIN' as const, email: admin.email };
    res.json({
      token: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
      admin: { id: admin.id, name: admin.name, email: admin.email },
    });
  })
);
