import { Router } from 'express';

import { authController } from '../controllers/auth.controller.js';
import { asyncHandler } from '../utils/async-handler.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireTrustedRequest } from '../middlewares/require-trusted-request.js';
import { loginLimiter, refreshLimiter } from '../middlewares/rate-limit.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema } from '../validations/auth.schemas.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  loginLimiter,
  requireTrustedRequest,
  validate(loginSchema, 'body'),
  asyncHandler(authController.login),
);
authRouter.post(
  '/refresh',
  refreshLimiter,
  requireTrustedRequest,
  asyncHandler(authController.refresh),
);
authRouter.post(
  '/logout',
  refreshLimiter,
  requireTrustedRequest,
  asyncHandler(authController.logout),
);
authRouter.get('/me', authenticate, asyncHandler(authController.me));
