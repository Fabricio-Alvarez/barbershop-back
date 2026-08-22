import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../errors/app-error.js';

interface ExpressBodyError extends Error {
  type?: string;
  status?: number;
}

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new AppError(404, 'NOT_FOUND', 'El recurso solicitado no existe.'));
};

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, _next) => {
  void _next;
  const bodyError =
    typeof error === 'object' && error !== null ? (error as ExpressBodyError) : undefined;

  if (bodyError?.type === 'entity.parse.failed') {
    response.status(400).json({
      error: { code: 'MALFORMED_JSON', message: 'El cuerpo JSON no tiene un formato válido.' },
    });
    return;
  }

  if (bodyError?.type === 'entity.too.large' || bodyError?.status === 413) {
    response.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'El cuerpo de la solicitud es demasiado grande.',
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos enviados.',
        details: error.flatten(),
      },
    });
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'La cita solicitada no existe.' },
    });
    return;
  }

  logger.error({ error, path: request.path }, 'Unhandled request error');
  response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Ocurrió un error inesperado.',
      ...(env.NODE_ENV === 'development' && { details: String(error) }),
    },
  });
};
