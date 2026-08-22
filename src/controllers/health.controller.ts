import type { Request, Response } from 'express';

import { prisma } from '../config/prisma.js';

export async function healthController(_request: Request, response: Response) {
  await prisma.$queryRaw`SELECT 1`;
  response.status(200).json({ data: { status: 'ok', timestamp: new Date().toISOString() } });
}
