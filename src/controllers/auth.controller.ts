import type { Request, Response } from 'express';

import { authService } from '../services/auth.service.js';
import type { LoginInput } from '../validations/auth.schemas.js';

export const authController = {
  async login(request: Request, response: Response) {
    const result = await authService.login(request.body as LoginInput);
    response.status(200).json({ data: result });
  },

  async me(request: Request, response: Response) {
    const profile = await authService.getProfile(request.admin!.id);
    response.status(200).json({ data: profile });
  },
};
