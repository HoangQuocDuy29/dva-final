import crypto from 'crypto';
import { prisma } from '../../config/prisma';
import { HttpError } from '../../utils/validation';
import { buildMarketingNewsletterEmail } from '../../utils/email/marketing.templates';
import { BatchSendSummary, sendResendBatch } from '../../utils/email/tournamentOps.templates';

export async function subscribeMarketingOptIn(input: {
  email: string;
  fullName?: string | null;
  source?: string;
}) {
  const email = String(input.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new HttpError(400, 'Please provide a valid email address.');
  }
  const existing = await prisma.marketingSubscriber.findUnique({ where: { email } });
  if (existing) {
    return prisma.marketingSubscriber.update({
      where: { id: existing.id },
      data: {
        isSubscribed: true,
        unsubscribedAt: null,
        ...(input.fullName ? { fullName: input.fullName.trim() } : {}),
      },
    });
  }
  return prisma.marketingSubscriber.create({
    data: {
      id: `msub-${crypto.randomUUID()}`,
      email,
      fullName: input.fullName ? input.fullName.trim() : null,
      source: input.source || 'PUBLIC_OPT_IN',
      isSubscribed: true,
      unsubscribeToken: crypto.randomBytes(24).toString('hex'),
    },
  });
}

export async function unsubscribeByToken(tokenRaw: string) {
  const token = String(tokenRaw || '').trim();
  if (!token) throw new HttpError(400, 'Missing unsubscribe token.');
  const existing = await prisma.marketingSubscriber.findUnique({
    where: { unsubscribeToken: token },
  });
  if (!existing) throw new HttpError(404, 'Unsubscribe link is invalid or expired.');
  if (!existing.isSubscribed) {
    return { unsubscribed: true, alreadyUnsubscribed: true, email: existing.email };
  }
  await prisma.marketingSubscriber.update({
    where: { id: existing.id },
    data: { isSubscribed: false, unsubscribedAt: new Date() },
  });
  return { unsubscribed: true, alreadyUnsubscribed: false, email: existing.email };
}

export async function listMarketingSubscribers() {
  const [activeCount, unsubscribedCount, recent] = await Promise.all([
    prisma.marketingSubscriber.count({ where: { isSubscribed: true } }),
    prisma.marketingSubscriber.count({ where: { isSubscribed: false } }),
    prisma.marketingSubscriber.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        email: true,
        fullName: true,
        source: true,
        isSubscribed: true,
        createdAt: true,
        unsubscribedAt: true,
      },
    }),
  ]);
  return { activeCount, unsubscribedCount, subscribers: recent };
}

export async function sendMarketingCampaign(payload: {
  subject: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  bannerUrl?: string;
}): Promise<BatchSendSummary> {
  const subscribers = await prisma.marketingSubscriber.findMany({
    where: { isSubscribed: true },
    select: { email: true, fullName: true, unsubscribeToken: true },
  });
  const messages = subscribers.map((sub) => {
    const built = buildMarketingNewsletterEmail({
      recipientName: sub.fullName,
      subject: payload.subject.trim(),
      headline: payload.headline.trim(),
      body: payload.body.trim(),
      ctaLabel: payload.ctaLabel?.trim() || undefined,
      ctaUrl: payload.ctaUrl?.trim() || undefined,
      bannerUrl: payload.bannerUrl?.trim() || undefined,
      unsubscribeToken: sub.unsubscribeToken,
    });
    return {
      to: sub.email,
      subject: built.subject,
      html: built.html,
      headers: built.headers,
    };
  });
  return sendResendBatch(messages);
}
