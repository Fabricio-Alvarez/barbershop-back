import 'dotenv/config';
import { z } from 'zod';

const isHttpOrigin = (value: string) => {
  try {
    const url = new URL(value.trim());
    const hasOnlyOrigin = url.pathname === '/' && !url.search && !url.hash;

    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      !url.username &&
      !url.password &&
      hasOnlyOrigin
    );
  } catch {
    return false;
  }
};

const httpOriginSchema = z
  .string()
  .trim()
  .min(1)
  .refine(isHttpOrigin, 'Must be an HTTP(S) origin without a path, query or credentials');

const corsOriginListSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => value.split(',').every((origin) => isHttpOrigin(origin)),
    'Every CORS origin must be an HTTP(S) origin without a path, query or credentials',
  );

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),
    JWT_EXPIRES_IN: z.string().default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    FRONTEND_URL: httpOriginSchema.optional(),
    CORS_ORIGIN: corsOriginListSchema.optional(),
    BUSINESS_TIMEZONE: z.string().default('America/Costa_Rica'),
    GLOBAL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    AVAILABILITY_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
    BOOKING_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    REFRESH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
    ADMIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  })
  .superRefine((configuration, context) => {
    if (
      configuration.NODE_ENV === 'production' &&
      !configuration.FRONTEND_URL &&
      !configuration.CORS_ORIGIN
    ) {
      context.addIssue({
        code: 'custom',
        path: ['FRONTEND_URL'],
        message: 'FRONTEND_URL or CORS_ORIGIN is required in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

export const env = {
  ...parsed.data,
  CORS_ORIGIN:
    parsed.data.CORS_ORIGIN ??
    (parsed.data.NODE_ENV === 'production' ? undefined : 'http://localhost:5173'),
};
