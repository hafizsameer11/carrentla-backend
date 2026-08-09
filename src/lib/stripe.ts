import Stripe from 'stripe';

import { env } from './env';
import { prisma } from './prisma';

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!env.stripe.secretKey) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(env.stripe.secretKey, { apiVersion: '2024-06-20' });
  }
  return stripeClient;
}

export async function verifyPaymentIntent(paymentIntentId: string): Promise<boolean> {
  const stripe = getStripe();
  if (!stripe) {
    // Dev mode: allow submissions when Stripe is not configured
    return env.nodeEnv === 'development' || paymentIntentId.startsWith('dev_');
  }
  if (paymentIntentId.startsWith('dev_')) {
    return env.nodeEnv !== 'production' || env.stripe.allowBypass;
  }
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  return intent.status === 'succeeded';
}

export async function ensureStripeCustomer(opts: {
  customerId: string;
  email: string;
  name: string;
}): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;

  const customer = await prisma.customer.findUnique({ where: { id: opts.customerId } });
  if (!customer) return null;
  if (customer.stripeCustomerId) return customer.stripeCustomerId;

  const created = await stripe.customers.create({
    email: opts.email,
    name: opts.name,
    metadata: { appCustomerId: opts.customerId },
  });
  await prisma.customer.update({
    where: { id: opts.customerId },
    data: { stripeCustomerId: created.id },
  });
  return created.id;
}

export async function createPaymentIntent(opts: {
  flowType: string;
  brokerCode: string;
  reservationRef: string;
  stripeCustomerId?: string | null;
}): Promise<{ clientSecret: string; paymentIntentId: string } | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const intent = await stripe.paymentIntents.create({
    amount: env.stripe.submitAmountCents,
    currency: env.stripe.currency,
    customer: opts.stripeCustomerId || undefined,
    setup_future_usage: opts.stripeCustomerId ? 'off_session' : undefined,
    automatic_payment_methods: { enabled: true },
    metadata: {
      flowType: opts.flowType,
      brokerCode: opts.brokerCode,
      reservationRef: opts.reservationRef,
    },
  });
  if (!intent.client_secret) return null;
  return { clientSecret: intent.client_secret, paymentIntentId: intent.id };
}

export type SavedCard = {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
};

export async function listPaymentMethods(stripeCustomerId: string): Promise<SavedCard[]> {
  const stripe = getStripe();
  if (!stripe) return [];

  const customer = await stripe.customers.retrieve(stripeCustomerId);
  const defaultId =
    !customer.deleted && typeof customer.invoice_settings?.default_payment_method === 'string'
      ? customer.invoice_settings.default_payment_method
      : null;

  const methods = await stripe.paymentMethods.list({
    customer: stripeCustomerId,
    type: 'card',
  });

  return methods.data.map((m) => ({
    id: m.id,
    brand: m.card?.brand ?? 'card',
    last4: m.card?.last4 ?? '••••',
    expMonth: m.card?.exp_month ?? 0,
    expYear: m.card?.exp_year ?? 0,
    isDefault: m.id === defaultId,
  }));
}

export async function createSetupIntent(stripeCustomerId: string): Promise<{
  clientSecret: string;
  setupIntentId: string;
} | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const intent = await stripe.setupIntents.create({
    customer: stripeCustomerId,
    payment_method_types: ['card'],
    usage: 'off_session',
  });
  if (!intent.client_secret) return null;
  return { clientSecret: intent.client_secret, setupIntentId: intent.id };
}

export async function setDefaultPaymentMethod(
  stripeCustomerId: string,
  paymentMethodId: string
): Promise<void> {
  const stripe = getStripe();
  if (!stripe) return;
  const method = await stripe.paymentMethods.retrieve(paymentMethodId);
  if (method.customer !== stripeCustomerId) {
    throw new Error('Payment method does not belong to this customer');
  }
  await stripe.customers.update(stripeCustomerId, {
    invoice_settings: { default_payment_method: paymentMethodId },
  });
}

export async function detachPaymentMethod(
  stripeCustomerId: string,
  paymentMethodId: string
): Promise<void> {
  const stripe = getStripe();
  if (!stripe) return;
  const method = await stripe.paymentMethods.retrieve(paymentMethodId);
  if (method.customer !== stripeCustomerId) {
    throw new Error('Payment method does not belong to this customer');
  }
  await stripe.paymentMethods.detach(paymentMethodId);
}
