import { Router } from 'express';
import { isStaff } from '../../middlewares/auth.middleware';
import { requireSuperAdmin } from '../../middlewares/rbac.middleware';
import { ah } from '../../middlewares/error.middleware';
import { applyPublicCacheHeaders } from '../../utils/cache';
import { sanitize } from '../../utils/validation';
import { CLUB_SCHEDULE_SLOT_SCHEMA } from '../../utils/schemas';
import {
  createClubScheduleSlot,
  deleteClubScheduleSlot,
  listAdminClubSchedules,
  listPublicClubSchedules,
  updateClubScheduleSlot,
} from './clubSchedules.service';

export const clubSchedulesRouter = Router();

clubSchedulesRouter.get(
  '/club-schedules',
  ah(async (req, res) => {
    applyPublicCacheHeaders(res, isStaff(req.user), { maxAgeSec: 60, swrSec: 180 });
    res.json(await listPublicClubSchedules());
  })
);

clubSchedulesRouter.get(
  '/admin/club-schedules',
  requireSuperAdmin,
  ah(async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await listAdminClubSchedules());
  })
);

clubSchedulesRouter.post(
  '/admin/club-schedules',
  requireSuperAdmin,
  ah(async (req, res) => {
    const data = sanitize(req.body, CLUB_SCHEDULE_SLOT_SCHEMA, { partial: true });
    res.status(201).json(await createClubScheduleSlot(data));
  })
);

clubSchedulesRouter.patch(
  '/admin/club-schedules/:id',
  requireSuperAdmin,
  ah(async (req, res) => {
    const data = sanitize(req.body, CLUB_SCHEDULE_SLOT_SCHEMA, { partial: true });
    res.json(await updateClubScheduleSlot(req.params.id, data));
  })
);

clubSchedulesRouter.delete(
  '/admin/club-schedules/:id',
  requireSuperAdmin,
  ah(async (req, res) => {
    res.json(await deleteClubScheduleSlot(req.params.id));
  })
);
