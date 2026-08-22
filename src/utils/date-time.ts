import { DateTime } from 'luxon';

import {
  APPOINTMENT_DURATION_MINUTES,
  CLOSED_WEEKDAYS,
  DAYS_PER_AVAILABILITY_RESPONSE,
  LAST_START_HOUR,
  OPENING_HOUR,
} from '../constants/business.js';
import { AppError } from '../errors/app-error.js';
import { env } from '../config/env.js';

export interface AvailabilitySlot {
  startsAt: string;
  endsAt: string;
  localDate: string;
  localTime: string;
  available: boolean;
}

export function parseBusinessDate(value: string): DateTime {
  const date = DateTime.fromISO(value, { zone: env.BUSINESS_TIMEZONE });

  if (!date.isValid || value.length !== 10) {
    throw new AppError(400, 'INVALID_DATE', 'La fecha debe tener formato YYYY-MM-DD.');
  }

  return date.startOf('day');
}

export function parseAndValidateAppointmentStart(value: string, now = DateTime.now()): Date {
  const parsed = DateTime.fromISO(value, { setZone: true });

  if (!parsed.isValid) {
    throw new AppError(400, 'INVALID_START_TIME', 'La fecha y hora de la cita no es válida.');
  }

  const local = parsed.setZone(env.BUSINESS_TIMEZONE);
  const isWholeHour = local.minute === 0 && local.second === 0 && local.millisecond === 0;
  const isBusinessHour = local.hour >= OPENING_HOUR && local.hour <= LAST_START_HOUR;

  if (CLOSED_WEEKDAYS.some((weekday) => weekday === local.weekday)) {
    throw new AppError(400, 'CLOSED_DAY', 'Los domingos la peluquería permanece cerrada.');
  }

  if (!isWholeHour || !isBusinessHour) {
    throw new AppError(
      400,
      'OUTSIDE_BUSINESS_HOURS',
      `Las citas comienzan cada hora entre las ${OPENING_HOUR}:00 y las ${LAST_START_HOUR}:00.`,
    );
  }

  if (local.toMillis() <= now.toMillis()) {
    throw new AppError(400, 'PAST_APPOINTMENT', 'No se puede reservar una cita en el pasado.');
  }

  return local.toUTC().toJSDate();
}

export function appointmentEnd(startsAt: Date): Date {
  return DateTime.fromJSDate(startsAt, { zone: 'utc' })
    .plus({ minutes: APPOINTMENT_DURATION_MINUTES })
    .toJSDate();
}

export function availabilityRange(weekStart: string): { start: DateTime; end: DateTime } {
  const start = parseBusinessDate(weekStart);
  return { start, end: start.plus({ days: DAYS_PER_AVAILABILITY_RESPONSE }) };
}

export function buildAvailabilitySlots(
  weekStart: string,
  reservedStarts: Date[],
  now = DateTime.now(),
): AvailabilitySlot[] {
  const { start } = availabilityRange(weekStart);
  const reserved = new Set(reservedStarts.map((date) => date.getTime()));
  const slots: AvailabilitySlot[] = [];

  for (let day = 0; day < DAYS_PER_AVAILABILITY_RESPONSE; day += 1) {
    const dayStart = start.plus({ days: day });
    if (CLOSED_WEEKDAYS.some((weekday) => weekday === dayStart.weekday)) continue;

    for (let hour = OPENING_HOUR; hour <= LAST_START_HOUR; hour += 1) {
      const slotStart = dayStart.set({ hour });
      const slotEnd = slotStart.plus({ minutes: APPOINTMENT_DURATION_MINUTES });
      slots.push({
        startsAt: slotStart.toISO() ?? '',
        endsAt: slotEnd.toISO() ?? '',
        localDate: slotStart.toISODate() ?? '',
        localTime: slotStart.toFormat('HH:mm'),
        available:
          slotStart.toMillis() > now.toMillis() && !reserved.has(slotStart.toUTC().toMillis()),
      });
    }
  }

  return slots;
}
