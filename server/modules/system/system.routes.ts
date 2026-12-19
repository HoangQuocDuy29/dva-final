import { Router } from 'express';
import { requireSuperAdmin } from '../../middlewares/rbac.middleware';
import { ah } from '../../middlewares/error.middleware';
import { sanitize } from '../../utils/validation';
import { COMMERCE_MODE_UPDATE_SCHEMA } from '../../utils/schemas';
import { getSystemStatus, updateCommerceMode } from './system.service';

export const systemRouter = Router();

systemRouter.get(
  '/system/status',
  ah(async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const status = await getSystemStatus();
    res.json(status);
  })
);

systemRouter.patch(
  '/admin/system/commerce-mode',
  requireSuperAdmin,
  ah(async (req, res) => {
    const raw = req.body && typeof req.body === 'object' ? req.body : {};
    const data = sanitize(raw, COMMERCE_MODE_UPDATE_SCHEMA, { partial: true });
    const resolveDate = (key: 'pauseStartDate' | 'pauseEndDate') =>
      raw[key] === null || raw[key] === '' ? null : data[key] !== undefined ? data[key] : undefined;
    const updated = await updateCommerceMode(
      {
        commercePaused: typeof data.commercePaused === 'boolean' ? data.commercePaused : undefined,
        message: data.message !== undefined ? data.message : undefined,
        pauseStartDate: resolveDate('pauseStartDate'),
        pauseEndDate: resolveDate('pauseEndDate'),
        seasonalTheme: data.seasonalTheme !== undefined ? data.seasonalTheme : undefined,
      },
      req.user?.email
    );
    res.json(updated);
  })
);
