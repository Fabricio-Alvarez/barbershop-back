import { Router } from 'express';

import { appointmentController } from '../controllers/appointment.controller.js';
import { authenticate } from '../middlewares/authenticate.js';
import { adminLimiter, availabilityLimiter, bookingLimiter } from '../middlewares/rate-limit.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  appointmentListQuerySchema,
  availabilityQuerySchema,
  createAppointmentSchema,
  updateAppointmentSchema,
  updateAppointmentStatusSchema,
} from '../validations/appointment.schemas.js';
import { uuidParamSchema } from '../validations/common.schemas.js';

export const publicAppointmentRouter = Router();
export const adminAppointmentRouter = Router();

publicAppointmentRouter.get(
  '/availability',
  availabilityLimiter,
  validate(availabilityQuerySchema, 'query'),
  asyncHandler(appointmentController.availability),
);
publicAppointmentRouter.post(
  '/appointments',
  bookingLimiter,
  validate(createAppointmentSchema, 'body'),
  asyncHandler(appointmentController.create),
);

adminAppointmentRouter.use(authenticate, adminLimiter);
adminAppointmentRouter.get(
  '/',
  validate(appointmentListQuerySchema, 'query'),
  asyncHandler(appointmentController.list),
);
adminAppointmentRouter.get(
  '/:id',
  validate(uuidParamSchema, 'params'),
  asyncHandler(appointmentController.getById),
);
adminAppointmentRouter.patch(
  '/:id',
  validate(uuidParamSchema, 'params'),
  validate(updateAppointmentSchema, 'body'),
  asyncHandler(appointmentController.update),
);
adminAppointmentRouter.patch(
  '/:id/status',
  validate(uuidParamSchema, 'params'),
  validate(updateAppointmentStatusSchema, 'body'),
  asyncHandler(appointmentController.setStatus),
);
adminAppointmentRouter.delete(
  '/:id',
  validate(uuidParamSchema, 'params'),
  asyncHandler(appointmentController.cancel),
);
