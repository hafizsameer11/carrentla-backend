import nodemailer from 'nodemailer';

import { env } from './env';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.smtpUrl) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport(env.smtpUrl);
  }
  return transporter;
}

export async function sendBrokerReportEmail(opts: {
  to: string;
  cc?: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<boolean> {
  const transport = getTransporter();
  if (!transport) {
    console.log('[MAIL] SMTP not configured. Would send to:', opts.to);
    console.log('[MAIL] Subject:', opts.subject);
    console.log('[MAIL] Body:', opts.text.slice(0, 500));
    return false;
  }
  await transport.sendMail({
    from: env.mailFrom,
    to: opts.to,
    cc: opts.cc,
    subject: opts.subject,
    text: opts.text,
    html: opts.html ?? opts.text.replace(/\n/g, '<br>'),
  });
  return true;
}
