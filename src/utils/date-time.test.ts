import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';

import { buildAvailabilitySlots, parseAndValidateAppointmentStart } from './date-time.js';

describe('appointment time rules', () => {
  const now = DateTime.fromISO('2026-08-16T08:00:00-06:00');

  it('accepts every whole-hour slot from 10:00 through 20:00', () => {
    expect(parseAndValidateAppointmentStart('2026-08-17T10:00:00-06:00', now)).toBeInstanceOf(Date);
    expect(parseAndValidateAppointmentStart('2026-08-17T20:00:00-06:00', now)).toBeInstanceOf(Date);
  });

  it('rejects a start after the last slot', () => {
    expect(() => parseAndValidateAppointmentStart('2026-08-17T21:00:00-06:00', now)).toThrow(
      'Las citas comienzan cada hora',
    );
  });

  it('rejects appointments on Sunday', () => {
    expect(() => parseAndValidateAppointmentStart('2026-08-23T10:00:00-06:00', now)).toThrow(
      'Los domingos',
    );
  });

  it('generates 66 weekly slots, closes Sunday, and marks reservations unavailable', () => {
    const reserved = new Date('2026-08-17T16:00:00.000Z');
    const slots = buildAvailabilitySlots('2026-08-17', [reserved], now);

    expect(slots).toHaveLength(66);
    expect(
      slots.find((slot) => slot.localDate === '2026-08-17' && slot.localTime === '10:00'),
    ).toMatchObject({ available: false });
    expect(slots.some((slot) => slot.localDate === '2026-08-23')).toBe(false);
  });
});
