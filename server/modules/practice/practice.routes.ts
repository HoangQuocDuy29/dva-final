import { Router, type Request, type Response } from 'express';
import { isSuperAdmin } from '../../middlewares/auth.middleware';
import { requireAdminOrSuperAdmin, requireSuperAdmin } from '../../middlewares/rbac.middleware';
import { ah } from '../../middlewares/error.middleware';
import { sanitize } from '../../utils/validation';
import {
  PRACTICE_ATTENDEE_SCHEMA,
  PRACTICE_DUPLICATE_SCHEMA,
  PRACTICE_SESSION_SCHEMA,
  PRACTICE_SETTINGS_SCHEMA,
  PRACTICE_TEMPLATE_SCHEMA,
  PRACTICE_WALLET_SCHEMA,
  PRACTICE_WALLET_TOPUP_SCHEMA,
} from '../../utils/schemas';
import * as svc from './practice.service';

export const practiceRouter = Router();

const actorOf = (req: Request) => req.user?.fullName || req.user?.email || undefined;
const sendNoStore = (res: Response, data: unknown) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(data);
};

// SESSIONS & SETTINGS
practiceRouter.get('/practice/sessions', requireAdminOrSuperAdmin, ah(async (req, res) => {
  sendNoStore(res, await svc.listPracticeSessions(isSuperAdmin(req.user)));
}));

practiceRouter.patch('/practice/settings', requireSuperAdmin, ah(async (req, res) => {
  const { defaultPracticeFee } = sanitize(req.body ?? {}, PRACTICE_SETTINGS_SCHEMA, { required: ['defaultPracticeFee'] });
  res.json(await svc.updateDefaultPracticeFee(defaultPracticeFee));
}));

practiceRouter.post('/practice/sessions', requireAdminOrSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_SESSION_SCHEMA, { required: ['title', 'date', 'courtName'] });
  res.status(201).json(await svc.createPracticeSession(data, { isSuperAdmin: isSuperAdmin(req.user), createdBy: actorOf(req) }));
}));

practiceRouter.post('/practice/sessions/:id/duplicate', requireAdminOrSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_DUPLICATE_SCHEMA, { partial: true });
  res.status(201).json(await svc.duplicatePracticeSession(req.params.id, data, { isSuperAdmin: isSuperAdmin(req.user), createdBy: actorOf(req) }));
}));

practiceRouter.patch('/practice/sessions/:id', requireAdminOrSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_SESSION_SCHEMA, { partial: true });
  res.json(await svc.updatePracticeSession(req.params.id, data, isSuperAdmin(req.user)));
}));

practiceRouter.delete('/practice/sessions/:id', requireSuperAdmin, ah(async (req, res) => {
  res.json(await svc.deletePracticeSession(req.params.id, actorOf(req)));
}));

// ATTENDEES (WAITLIST, BULK MARK ATTENDED, PROMOTE)
practiceRouter.post('/practice/sessions/:id/attendees', requireAdminOrSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_ATTENDEE_SCHEMA, { required: ['fullName'] });
  res.status(201).json(await svc.addPracticeAttendee(req.params.id, data, isSuperAdmin(req.user), actorOf(req)));
}));

practiceRouter.post('/practice/sessions/:id/attendees/mark-all-attended', requireAdminOrSuperAdmin, ah(async (req, res) => {
  res.json(await svc.markAllAttendeesAttended(req.params.id, isSuperAdmin(req.user)));
}));

practiceRouter.patch('/practice/attendees/:id', requireAdminOrSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_ATTENDEE_SCHEMA, { partial: true });
  res.json(await svc.updatePracticeAttendee(req.params.id, data, isSuperAdmin(req.user), actorOf(req)));
}));

practiceRouter.post('/practice/attendees/:id/promote', requireAdminOrSuperAdmin, ah(async (req, res) => {
  res.json(await svc.promotePracticeAttendee(req.params.id, isSuperAdmin(req.user)));
}));

practiceRouter.delete('/practice/attendees/:id', requireSuperAdmin, ah(async (req, res) => {
  res.json(await svc.deletePracticeAttendee(req.params.id, actorOf(req)));
}));

// DRILL TEMPLATES
practiceRouter.get('/practice/templates', requireAdminOrSuperAdmin, ah(async (_req, res) => {
  sendNoStore(res, await svc.listPracticeTemplates());
}));

practiceRouter.post('/practice/templates', requireSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_TEMPLATE_SCHEMA, { required: ['title', 'content'] });
  res.status(201).json(await svc.createPracticeTemplate(data));
}));

practiceRouter.patch('/practice/templates/:id', requireSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_TEMPLATE_SCHEMA, { partial: true });
  res.json(await svc.updatePracticeTemplate(req.params.id, data));
}));

practiceRouter.delete('/practice/templates/:id', requireSuperAdmin, ah(async (req, res) => {
  res.json(await svc.deletePracticeTemplate(req.params.id));
}));

// MEMBER WALLETS & LEDGER
practiceRouter.get('/practice/wallets', requireAdminOrSuperAdmin, ah(async (_req, res) => {
  sendNoStore(res, await svc.listPracticeWallets());
}));

practiceRouter.get('/practice/wallets/:id/transactions', requireAdminOrSuperAdmin, ah(async (req, res) => {
  sendNoStore(res, await svc.listWalletTransactions(req.params.id));
}));

practiceRouter.post('/practice/wallets', requireSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_WALLET_SCHEMA, { required: ['fullName'] });
  res.status(201).json(await svc.createPracticeWallet(data, actorOf(req)));
}));

practiceRouter.post('/practice/wallets/:id/topup', requireSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_WALLET_TOPUP_SCHEMA, { required: ['amount'] });
  res.json(await svc.topupPracticeWallet(req.params.id, data, actorOf(req)));
}));

practiceRouter.patch('/practice/wallets/:id', requireSuperAdmin, ah(async (req, res) => {
  const data = sanitize(req.body ?? {}, PRACTICE_WALLET_SCHEMA, { partial: true });
  res.json(await svc.updatePracticeWallet(req.params.id, data));
}));

practiceRouter.delete('/practice/wallets/:id', requireSuperAdmin, ah(async (req, res) => {
  res.json(await svc.deletePracticeWallet(req.params.id));
}));
