import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';

import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/app-error.js';
import type { LoginInput } from '../validations/auth.schemas.js';

const DUMMY_HASH = '$2b$12$WlvJ5KJYnIuZJrdp7JhYB.XGfaG9XUNZLtkakYp0iCzXFzVgyANtK';

export const authService = {
  async login(input: LoginInput) {
    const admin = await prisma.admin.findUnique({ where: { email: input.email } });
    const passwordMatches = await bcrypt.compare(input.password, admin?.passwordHash ?? DUMMY_HASH);

    if (!admin || !passwordMatches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
    }

    const token = jwt.sign({ email: admin.email }, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: admin.id,
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
      issuer: 'barbershop-api',
      audience: 'barbershop-admin',
    });

    return {
      token,
      admin: { id: admin.id, name: admin.name, email: admin.email },
    };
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
