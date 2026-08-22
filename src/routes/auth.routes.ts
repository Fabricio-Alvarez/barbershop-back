import { Router } from 'express';

import { authController } from '../controllers/auth.controller.js';
import { asyncHandler } from '../utils/async-handler.js';
import { authenticate } from '../middlewares/authenticate.js';
import { loginLimiter } from '../middlewares/rate-limit.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema } from '../validations/auth.schemas.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  loginLimiter,
  validate(loginSchema, 'body'),
  asyncHandler(authController.login),
);
authRouter.get('/me', authenticate, asyncHandler(authController.me));
