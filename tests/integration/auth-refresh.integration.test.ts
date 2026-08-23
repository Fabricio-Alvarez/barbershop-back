import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { app } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import type { AppError } from '../../src/errors/app-error.js';
import { authService, hashRefreshToken } from '../../src/services/auth.service.js';

const email = `refresh-test-${randomUUID()}@example.com`;
const password = 'RefreshTest123!';
let adminId = '';

describe.sequential('Refresh token sessions', () => {
  beforeAll(async () => {
    const admin = await prisma.admin.create({
      data: {
        name: 'Refresh Test Admin',
        email,
        passwordHash: await bcrypt.hash(password, 4),
      },
    });
    adminId = admin.id;
  });

  afterAll(async () => {
    if (adminId) await prisma.admin.deleteMany({ where: { id: adminId } });
    await prisma.$disconnect();
  });

  it('stores only a hash and rotates the refresh token', async () => {
    const login = await authService.login({ email, password });
    const originalHash = hashRefreshToken(login.refreshToken);
    const stored = await prisma.refreshSession.findUniqueOrThrow({
      where: { tokenHash: originalHash },
    });

    expect(stored.tokenHash).toBe(originalHash);
    expect(stored.tokenHash).not.toBe(login.refreshToken);

    const refreshed = await authService.refresh(login.refreshToken);
    expect(refreshed.refreshToken).not.toBe(login.refreshToken);

    const rotated = await prisma.refreshSession.findUniqueOrThrow({
      where: { tokenHash: originalHash },
    });
    expect(rotated.revocationReason).toBe('ROTATED');
    expect(rotated.replacedByTokenHash).toBe(hashRefreshToken(refreshed.refreshToken));
  });

  it('detects reuse and revokes the complete token family', async () => {
    const login = await authService.login({ email, password });
    const refreshed = await authService.refresh(login.refreshToken);

    await expect(authService.refresh(login.refreshToken)).rejects.toMatchObject<AppError>({
      statusCode: 401,
      code: 'REFRESH_TOKEN_REUSED',
    });

    await expect(authService.refresh(refreshed.refreshToken)).rejects.toMatchObject<AppError>({
      statusCode: 401,
      code: 'REFRESH_TOKEN_REUSED',
    });
  });

  it('revokes the session family on logout', async () => {
    const login = await authService.login({ email, password });
    await authService.logout(login.refreshToken);

    const session = await prisma.refreshSession.findUniqueOrThrow({
      where: { tokenHash: hashRefreshToken(login.refreshToken) },
    });
    expect(session.revocationReason).toBe('LOGOUT');
    expect(session.revokedAt).not.toBeNull();
  });

  it('keeps the refresh token out of JSON and rotates it through an HttpOnly cookie', async () => {
    const browser = request.agent(app);
    const login = await browser
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', '1')
      .send({ email, password });

    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toEqual(expect.any(String));
    expect(login.body.data.refreshToken).toBeUndefined();
    expect(login.headers['set-cookie']?.[0]).toContain('HttpOnly');
    expect(login.headers['set-cookie']?.[0]).toContain('Path=/api/v1/auth');

    const refresh = await browser.post('/api/v1/auth/refresh').set('X-CSRF-Token', '1');
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.accessToken).toEqual(expect.any(String));
    expect(refresh.body.data.refreshToken).toBeUndefined();
    expect(refresh.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const logout = await browser.post('/api/v1/auth/logout').set('X-CSRF-Token', '1');
    expect(logout.status).toBe(204);
    expect(logout.headers['set-cookie']?.[0]).toContain('Expires=Thu, 01 Jan 1970');
  });
});
