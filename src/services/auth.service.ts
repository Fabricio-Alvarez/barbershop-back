import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';

import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/app-error.js';
import type { LoginInput } from '../validations/auth.schemas.js';

const DUMMY_HASH = '$2b$12$WlvJ5KJYnIuZJrdp7JhYB.XGfaG9XUNZLtkakYp0iCzXFzVgyANtK';
const REFRESH_TOKEN_BYTES = 64;

interface SessionContext {
  ipAddress?: string;
  userAgent?: string;
}

const refreshTokenExpiry = () =>
  new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

export const generateRefreshToken = () => randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');

export const hashRefreshToken = (token: string) =>
  createHash('sha256').update(token, 'utf8').digest('hex');

const createAccessToken = (admin: { id: string; email: string }) =>
  jwt.sign({ email: admin.email, tokenType: 'access' }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: admin.id,
    jwtid: randomUUID(),
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'barbershop-api',
    audience: 'barbershop-admin',
  });

const publicAdmin = (admin: { id: string; name: string; email: string }) => ({
  id: admin.id,
  name: admin.name,
  email: admin.email,
});

const invalidRefreshToken = () =>
  new AppError(401, 'INVALID_REFRESH_TOKEN', 'La sesión expiró o no es válida.');

const revokeFamily = async (familyId: string, reason: string) => {
  await prisma.refreshSession.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date(), revocationReason: reason },
  });
};

export const authService = {
  async login(input: LoginInput, context: SessionContext = {}) {
    const admin = await prisma.admin.findUnique({ where: { email: input.email } });
    const passwordMatches = await bcrypt.compare(input.password, admin?.passwordHash ?? DUMMY_HASH);

    if (!admin || !passwordMatches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
    }

    await prisma.refreshSession.deleteMany({ where: { expiresAt: { lte: new Date() } } });

    const refreshToken = generateRefreshToken();
    const expiresAt = refreshTokenExpiry();

    await prisma.refreshSession.create({
      data: {
        familyId: randomUUID(),
        tokenHash: hashRefreshToken(refreshToken),
        adminId: admin.id,
        expiresAt,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
    });

    return {
      accessToken: createAccessToken(admin),
      refreshToken,
      refreshTokenExpiresAt: expiresAt,
      admin: publicAdmin(admin),
    };
  },

  async refresh(refreshToken: string, context: SessionContext = {}) {
    const tokenHash = hashRefreshToken(refreshToken);
    const currentSession = await prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { admin: { select: { id: true, name: true, email: true } } },
    });

    if (!currentSession) throw invalidRefreshToken();

    if (currentSession.revokedAt) {
      await revokeFamily(currentSession.familyId, 'REUSE_DETECTED');
      throw new AppError(
        401,
        'REFRESH_TOKEN_REUSED',
        'La sesión fue revocada por seguridad. Inicia sesión nuevamente.',
      );
    }

    const now = new Date();
    if (currentSession.expiresAt <= now) {
      await prisma.refreshSession.updateMany({
        where: { id: currentSession.id, revokedAt: null },
        data: { revokedAt: now, revocationReason: 'EXPIRED' },
      });
      throw invalidRefreshToken();
    }

    const nextRefreshToken = generateRefreshToken();
    const nextTokenHash = hashRefreshToken(nextRefreshToken);
    const rotated = await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.refreshSession.updateMany({
        where: {
          id: currentSession.id,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          revokedAt: now,
          revocationReason: 'ROTATED',
          replacedByTokenHash: nextTokenHash,
          lastUsedAt: now,
        },
      });

      if (claimed.count !== 1) return false;

      await transaction.refreshSession.create({
        data: {
          familyId: currentSession.familyId,
          tokenHash: nextTokenHash,
          adminId: currentSession.adminId,
          expiresAt: currentSession.expiresAt,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
        },
      });

      return true;
    });

    if (!rotated) {
      await revokeFamily(currentSession.familyId, 'REUSE_DETECTED');
      throw new AppError(
        401,
        'REFRESH_TOKEN_REUSED',
        'La sesión fue revocada por seguridad. Inicia sesión nuevamente.',
      );
    }

    return {
      accessToken: createAccessToken(currentSession.admin),
      refreshToken: nextRefreshToken,
      refreshTokenExpiresAt: currentSession.expiresAt,
      admin: publicAdmin(currentSession.admin),
    };
  },

  async logout(refreshToken?: string) {
    if (!refreshToken) return;

    const session = await prisma.refreshSession.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
      select: { familyId: true },
    });

    if (session) await revokeFamily(session.familyId, 'LOGOUT');
  },

  async getProfile(id: string) {
    const admin = await prisma.admin.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    if (!admin) {
      throw new AppError(401, 'UNAUTHORIZED', 'La cuenta ya no está disponible.');
    }

    return admin;
  },
};
