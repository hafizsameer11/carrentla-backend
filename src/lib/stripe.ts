import Stripe from 'stripe';

import { env } from './env';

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
    return env.nodeEnv === 'development';
  }
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  return intent.status === 'succeeded';
}

export async function createPaymentIntent(opts: {
  flowType: string;
  brokerCode: string;
  reservationRef: string;
}): Promise<{ clientSecret: string; paymentIntentId: string } | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const intent = await stripe.paymentIntents.create({
    amount: env.stripe.submitAmountCents,
    currency: env.stripe.currency,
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
