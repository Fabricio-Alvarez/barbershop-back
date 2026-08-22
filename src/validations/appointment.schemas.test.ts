import { describe, expect, it } from 'vitest';

import { createAppointmentSchema } from './appointment.schemas.js';

describe('createAppointmentSchema', () => {
  it('normalizes public booking data', () => {
    const result = createAppointmentSchema.parse({
      customerName: '  Ana   <Pérez>  ',
      phone: ' +506 8888-7777 ',
      email: ' ANA@EXAMPLE.COM ',
      startsAt: '2026-08-18T10:00:00-06:00',
      confirmed: true,
    });

    expect(result.customerName).toBe('Ana Pérez');
    expect(result.email).toBe('ana@example.com');
  });

  it('requires explicit confirmation', () => {
    const result = createAppointmentSchema.safeParse({
      customerName: 'Ana Pérez',
      phone: '88887777',
      startsAt: '2026-08-18T10:00:00-06:00',
      confirmed: false,
    });

    expect(result.success).toBe(false);
  });
});
