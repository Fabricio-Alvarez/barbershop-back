import { rateLimit } from 'express-rate-limit';

import { env } from '../config/env.js';

const commonOptions = {
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
  passOnStoreError: false,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Demasiadas solicitudes. Espera unos minutos antes de intentarlo nuevamente.',
    },
  },
};

export const globalApiLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  limit: env.GLOBAL_RATE_LIMIT_MAX,
  skip: (request) => request.path === '/health',
});

export const availabilityLimiter = rateLimit({
  ...commonOptions,
  windowMs: 60 * 1000,
  limit: env.AVAILABILITY_RATE_LIMIT_MAX,
});

export const bookingLimiter = rateLimit({
  ...commonOptions,
  windowMs: 10 * 60 * 1000,
  limit: env.BOOKING_RATE_LIMIT_MAX,
});

export const loginLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  limit: env.LOGIN_RATE_LIMIT_MAX,
});

export const refreshLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  limit: env.REFRESH_RATE_LIMIT_MAX,
});

export const adminLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  limit: env.ADMIN_RATE_LIMIT_MAX,
});

export const documentationLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  limit: 100,
});
