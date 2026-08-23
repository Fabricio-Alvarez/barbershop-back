import type { CookieOptions, Request, Response } from 'express';

import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';

export const REFRESH_COOKIE_NAME =
  env.NODE_ENV === 'production' ? '__Secure-barbershop_refresh' : 'barbershop_refresh';

const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  partitioned: env.NODE_ENV === 'production',
  priority: 'high',
  path: '/api/v1/auth',
};

export const setRefreshCookie = (response: Response, token: string, expiresAt: Date) => {
  response.cookie(REFRESH_COOKIE_NAME, token, { ...baseCookieOptions, expires: expiresAt });
};

export const clearRefreshCookie = (response: Response) => {
  response.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions);
};

export function readRefreshCookie(request: Request): string;
export function readRefreshCookie(request: Request, required: false): string | undefined;
export function readRefreshCookie(request: Request, required = true): string | undefined {
  const value = request.cookies?.[REFRESH_COOKIE_NAME] as unknown;

  if (typeof value === 'string' && value.length > 0) return value;
  if (!required) return undefined;

  throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'La sesión expiró o no es válida.');
}
