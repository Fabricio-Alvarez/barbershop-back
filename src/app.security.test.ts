import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import { app } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

describe.sequential('HTTP security', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns safe headers, a request ID and a uniform 404 response', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'El recurso solicitado no existe.' },
    });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('rejects malformed JSON without exposing an internal exception', async () => {
    const response = await request(app)
      .post('/api/v1/appointments')
      .set('Content-Type', 'application/json')
      .send('{"customerName":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'MALFORMED_JSON',
        message: 'El cuerpo JSON no tiene un formato válido.',
      },
    });
  });

  it('rejects request bodies larger than 20 KB', async () => {
    const response = await request(app)
      .post('/api/v1/appointments')
      .send({ customerName: 'A'.repeat(21 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('blocks an origin that is not explicitly allowed', async () => {
    const response = await request(app)
      .get('/api/v1/does-not-exist')
      .set('Origin', 'https://attacker.example');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('allows the configured frontend origin', async () => {
    const configuredOrigin = env.FRONTEND_URL ?? env.CORS_ORIGIN?.split(',')[0]?.trim();

    expect(configuredOrigin).toBeDefined();

    const response = await request(app)
      .get('/api/v1/does-not-exist')
      .set('Origin', configuredOrigin!);

    expect(response.status).toBe(404);
    expect(response.headers['access-control-allow-origin']).toBe(configuredOrigin);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers.vary).toContain('Origin');
  });

  it('answers a valid CORS preflight request', async () => {
    const configuredOrigin = env.FRONTEND_URL ?? env.CORS_ORIGIN?.split(',')[0]?.trim();

    expect(configuredOrigin).toBeDefined();

    const response = await request(app)
      .options('/api/v1/appointments')
      .set('Origin', configuredOrigin!)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-csrf-token');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(configuredOrigin);
    expect(response.headers['access-control-allow-methods']).toContain('POST');
    expect(response.headers['access-control-allow-headers']).toContain('Content-Type');
    expect(response.headers['access-control-allow-headers']).toContain('X-CSRF-Token');
  });

  it('rejects a session mutation without the CSRF protection header', async () => {
    const response = await request(app).post('/api/v1/auth/refresh');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_VALIDATION_FAILED');
  });

  it('rejects refresh when the HttpOnly cookie is missing', async () => {
    const response = await request(app).post('/api/v1/auth/refresh').set('X-CSRF-Token', '1');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('requires a JWT on administration endpoints', async () => {
    const response = await request(app).get('/api/v1/admin/appointments');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a malformed bearer token', async () => {
    const response = await request(app)
      .get('/api/v1/admin/appointments')
      .set('Authorization', 'Bearer not-a-valid-jwt');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects a validly signed JWT that uses a non-approved algorithm', async () => {
    const token = jwt.sign({ email: 'admin@example.com' }, env.JWT_SECRET, {
      algorithm: 'HS384',
      subject: '00000000-0000-4000-8000-000000000001',
      issuer: 'barbershop-api',
      audience: 'barbershop-admin',
    });
    const response = await request(app)
      .get('/api/v1/admin/appointments')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects a correctly signed JWT that is not identified as an access token', async () => {
    const token = jwt.sign({ email: 'admin@example.com' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: '00000000-0000-4000-8000-000000000001',
      issuer: 'barbershop-api',
      audience: 'barbershop-admin',
    });
    const response = await request(app)
      .get('/api/v1/admin/appointments')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rate limits repeated booking attempts from the same IP', async () => {
    const clientIp = '198.51.100.77';

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await request(app)
        .post('/api/v1/appointments')
        .set('X-Forwarded-For', clientIp)
        .send({});

      expect(response.status).toBe(422);
    }

    const blocked = await request(app)
      .post('/api/v1/appointments')
      .set('X-Forwarded-For', clientIp)
      .send({});

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(blocked.headers['ratelimit-policy']).toBeDefined();
  });
});
