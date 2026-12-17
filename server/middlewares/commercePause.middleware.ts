import type { RequestHandler } from 'express';
import { prisma } from '../config/prisma';
import { isSuperAdmin } from './auth.middleware';
import { COMMERCE_PAUSED_BLOCK_ERROR, getSystemStatus } from '../modules/system/system.service';

/**
 * Blocks public commerce order/booking creation with HTTP 503 when Commerce Pause is active.
 * Always allows SUPERADMIN operations to pass through uninterrupted.
 */
export const requireCommerceActive: RequestHandler = async (req, res, next) => {
  try {
    if (isSuperAdmin(req.user)) return next();

    const status = await getSystemStatus();
    if (status.commercePaused) {
      return void res.status(503).json({
        error: COMMERCE_PAUSED_BLOCK_ERROR,
        commercePaused: true,
        message: status.message,
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Blocks paid Training & Scrimmage registrations (price > 0) with HTTP 503 when Commerce Pause is active.
 * Free courses (price <= 0) and SUPERADMIN requests are allowed through.
 */
export const requirePaidTrainingCommerceActive: RequestHandler = async (req, res, next) => {
  try {
    if (isSuperAdmin(req.user)) return next();

    const status = await getSystemStatus();
    if (!status.commercePaused) return next();

    const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId.trim() : '';
    let isPaidCourse = true;

    if (courseId) {
      const course = await prisma.trainingCourse.findUnique({
        where: { id: courseId },
        select: { price: true },
      });
      if (course && Number(course.price || 0) <= 0) {
        isPaidCourse = false;
      }
    }

    if (isPaidCourse) {
      return void res.status(503).json({
        error: COMMERCE_PAUSED_BLOCK_ERROR,
        commercePaused: true,
        message: status.message,
      });
    }

    return next();
  } catch (err) {
    return next(err);
  }
};
