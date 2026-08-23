import type { Request, Response } from 'express';

import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from '../utils/refresh-cookie.js';
import { authService } from '../services/auth.service.js';
import type { LoginInput } from '../validations/auth.schemas.js';

const requestContext = (request: Request) => ({
  ipAddress: request.ip,
  userAgent: request.get('user-agent')?.slice(0, 500),
});

const publicSession = (session: {
  accessToken: string;
  admin: { id: string; name: string; email: string };
}) => ({ accessToken: session.accessToken, admin: session.admin });

export const authController = {
  async login(request: Request, response: Response) {
    await authService.logout(readRefreshCookie(request, false));
    const session = await authService.login(request.body as LoginInput, requestContext(request));
    setRefreshCookie(response, session.refreshToken, session.refreshTokenExpiresAt);
    response.setHeader('Cache-Control', 'no-store');
    response.status(200).json({ data: publicSession(session) });
  },

  async refresh(request: Request, response: Response) {
    const refreshToken = readRefreshCookie(request);

    try {
      const session = await authService.refresh(refreshToken, requestContext(request));
      setRefreshCookie(response, session.refreshToken, session.refreshTokenExpiresAt);
      response.setHeader('Cache-Control', 'no-store');
      response.status(200).json({ data: publicSession(session) });
    } catch (error) {
      clearRefreshCookie(response);
      throw error;
    }
  },

  async logout(request: Request, response: Response) {
    await authService.logout(readRefreshCookie(request, false));
    clearRefreshCookie(response);
    response.status(204).send();
  },

  async me(request: Request, response: Response) {
    const profile = await authService.getProfile(request.admin!.id);
    response.status(200).json({ data: profile });
  },
};
