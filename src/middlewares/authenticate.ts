import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';

interface JwtPayload {
  sub: string;
  email: string;
  tokenType: string;
}

export const authenticate: RequestHandler = (request, _response, next) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Debes iniciar sesión.'));
    return;
  }

  try {
    const payload = jwt.verify(authorization.slice(7), env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'barbershop-api',
      audience: 'barbershop-admin',
    }) as JwtPayload;

    if (
      payload.tokenType !== 'access' ||
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string'
    ) {
      throw new Error('Unexpected token payload');
    }

    request.admin = { id: payload.sub, email: payload.email };
    next();
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'La sesión expiró o no es válida.'));
  }
};
