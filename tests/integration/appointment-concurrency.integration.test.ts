import { AppointmentStatus } from '@prisma/client';
import { DateTime } from 'luxon';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import { prisma } from '../../src/config/prisma.js';
import { AppError } from '../../src/errors/app-error.js';
import { appointmentService } from '../../src/services/appointment.service.js';

const baseSlot = DateTime.now()
  .setZone(env.BUSINESS_TIMEZONE)
  .plus({ years: 5 })
  .startOf('week')
  .set({ hour: 10, minute: 0, second: 0, millisecond: 0 });

const slots = [0, 1, 2].map((days) => baseSlot.plus({ days }).toUTC().toJSDate());

async function removeTestAppointments() {
  await prisma.appointment.deleteMany({ where: { startsAt: { in: slots } } });
}

describe.sequential('PostgreSQL appointment integrity', () => {
  beforeAll(removeTestAppointments);

  afterAll(async () => {
    await removeTestAppointments();
    await prisma.$disconnect();
  });

  it('accepts exactly one of several simultaneous reservations for the same slot', async () => {
    const startsAt = baseSlot.toISO();
    expect(startsAt).not.toBeNull();

    const attempts = await Promise.allSettled(
      Array.from({ length: 8 }, (_, index) =>
        appointmentService.create({
          customerName: `Concurrency Test ${index}`,
          phone: `+506 8800 00${index.toString().padStart(2, '0')}`,
          startsAt: startsAt!,
          confirmed: true,
        }),
      ),
    );

    const fulfilled = attempts.filter((result) => result.status === 'fulfilled');
    const rejected = attempts.filter((result) => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(7);
    for (const result of rejected) {
      expect(result.reason).toBeInstanceOf(AppError);
      expect(result.reason).toMatchObject({ statusCode: 409, code: 'SLOT_UNAVAILABLE' });
    }

    const activeCount = await prisma.appointment.count({
      where: {
        startsAt: slots[0],
        status: { in: [AppointmentStatus.BOOKED, AppointmentStatus.COMPLETED] },
      },
    });
    expect(activeCount).toBe(1);
  });

  it('keeps cancelled history while allowing the released slot to be booked again', async () => {
    const startsAt = baseSlot.plus({ days: 1 }).toISO();
    expect(startsAt).not.toBeNull();

    const first = await appointmentService.create({
      customerName: 'Cancelled Concurrency Test',
      phone: '+506 8811 1111',
      startsAt: startsAt!,
      confirmed: true,
    });
    await appointmentService.setStatus(first.id, AppointmentStatus.CANCELLED);

    const replacement = await appointmentService.create({
      customerName: 'Replacement Concurrency Test',
      phone: '+506 8822 2222',
      startsAt: startsAt!,
      confirmed: true,
    });

    expect(replacement.status).toBe(AppointmentStatus.BOOKED);
    const records = await prisma.appointment.findMany({
      where: { startsAt: slots[1] },
      orderBy: { createdAt: 'asc' },
    });
    expect(records.map((record) => record.status).sort()).toEqual([
      AppointmentStatus.BOOKED,
      AppointmentStatus.CANCELLED,
    ]);
  });

  it('lets PostgreSQL reject a duration different from one hour', async () => {
    const startsAt = slots[2]!;
    const endsAt = DateTime.fromJSDate(startsAt, { zone: 'utc' }).plus({ minutes: 30 }).toJSDate();

    await expect(
      prisma.appointment.create({
        data: {
          customerName: 'Constraint Test',
          phone: '+506 8833 3333',
          startsAt,
          endsAt,
        },
      }),
    ).rejects.toBeDefined();

    await expect(prisma.appointment.count({ where: { startsAt } })).resolves.toBe(0);
  });
});
