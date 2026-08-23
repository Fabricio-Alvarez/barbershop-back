import type { RequestHandler } from 'express';

import { AppError } from '../errors/app-error.js';

const CSRF_HEADER = 'x-csrf-token';
const CSRF_HEADER_VALUE = '1';

export const requireTrustedRequest: RequestHandler = (request, _response, next) => {
  if (request.get(CSRF_HEADER) !== CSRF_HEADER_VALUE) {
    next(
      new AppError(
        403,
        'CSRF_VALIDATION_FAILED',
        'La solicitud no superó la validación de seguridad.',
      ),
    );
    return;
  }

  next();
};
