import { Router } from 'express';
import { ah, publicWriteLimiter } from '../../middlewares/error.middleware';
import { requireSuperAdmin } from '../../middlewares/rbac.middleware';
import { EM, S, U, sanitize } from '../../utils/validation';
import {
  listMarketingSubscribers,
  sendMarketingCampaign,
  subscribeMarketingOptIn,
  unsubscribeByToken,
} from './marketing.service';

export const marketingRouter = Router();

const SUBSCRIBE_SCHEMA = {
  email: EM,
  fullName: S(100),
  source: S(60),
};

const CAMPAIGN_SCHEMA = {
  subject: S(180, 3),
  headline: S(180, 3),
  body: S(5000, 10),
  ctaLabel: S(60),
  ctaUrl: U,
  bannerUrl: U,
};

// Public voluntary newsletter opt-in
marketingRouter.post(
  '/marketing/subscribe',
  publicWriteLimiter,
  ah(async (req, res) => {
    const data = sanitize(req.body ?? {}, SUBSCRIBE_SCHEMA, { required: ['email'] });
    await subscribeMarketingOptIn({
      email: data.email,
      fullName: data.fullName,
      source: data.source || 'PUBLIC_OPT_IN',
    });
    res.status(201).json({ subscribed: true });
  })
);

// Public one-click unsubscribe (GET for browser page / POST for RFC 8058 mail clients)
marketingRouter.get(
  '/marketing/unsubscribe',
  ah(async (req, res) => {
    const result = await unsubscribeByToken(String(req.query.token || ''));
    res.json(result);
  })
);

marketingRouter.post(
  '/marketing/unsubscribe',
  publicWriteLimiter,
  ah(async (req, res) => {
    const token = String(req.query.token || req.body?.token || '');
    const result = await unsubscribeByToken(token);
    res.json(result);
  })
);

// SUPERADMIN only: view subscriber counts & send newsletter campaign
marketingRouter.get(
  '/admin/marketing/subscribers',
  requireSuperAdmin,
  ah(async (_req, res) => {
    res.json(await listMarketingSubscribers());
  })
);

marketingRouter.post(
  '/admin/marketing/send',
  requireSuperAdmin,
  ah(async (req, res) => {
    const data = sanitize(req.body ?? {}, CAMPAIGN_SCHEMA, {
      required: ['subject', 'headline', 'body'],
    });
    const summary = await sendMarketingCampaign(data as any);
    res.json(summary);
  })
);
