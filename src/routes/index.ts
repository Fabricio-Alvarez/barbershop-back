import { Router } from 'express';

import { healthController } from '../controllers/health.controller.js';
import { asyncHandler } from '../utils/async-handler.js';
import { adminAppointmentRouter, publicAppointmentRouter } from './appointment.routes.js';
import { authRouter } from './auth.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', asyncHandler(healthController));
apiRouter.use('/auth', authRouter);
apiRouter.use('/', publicAppointmentRouter);
apiRouter.use('/admin/appointments', adminAppointmentRouter);
