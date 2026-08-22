import { AppointmentStatus, Prisma } from '@prisma/client';

import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/app-error.js';
import {
  appointmentEnd,
  availabilityRange,
  buildAvailabilitySlots,
  parseAndValidateAppointmentStart,
} from '../utils/date-time.js';
import type {
  AppointmentListQuery,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from '../validations/appointment.schemas.js';

function isUniqueConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function throwSlotConflict(): never {
  throw new AppError(
    409,
    'SLOT_UNAVAILABLE',
    'Ese horario acaba de ser reservado. Elige otro disponible.',
  );
}

export const appointmentService = {
  async getAvailability(weekStart: string) {
    const { start, end } = availabilityRange(weekStart);
    const appointments = await prisma.appointment.findMany({
      where: {
        startsAt: { gte: start.toUTC().toJSDate(), lt: end.toUTC().toJSDate() },
        status: { in: [AppointmentStatus.BOOKED, AppointmentStatus.COMPLETED] },
      },
      select: { startsAt: true },
    });

    return {
      timezone: env.BUSINESS_TIMEZONE,
      weekStart: start.toISODate(),
      slots: buildAvailabilitySlots(
        weekStart,
        appointments.map((appointment) => appointment.startsAt),
      ),
    };
  },

  async create(input: CreateAppointmentInput) {
    const startsAt = parseAndValidateAppointmentStart(input.startsAt);

    try {
      return await prisma.appointment.create({
        data: {
          customerName: input.customerName,
          phone: input.phone,
          email: input.email ?? null,
          startsAt,
          endsAt: appointmentEnd(startsAt),
        },
      });
    } catch (error: unknown) {
      if (isUniqueConflict(error)) throwSlotConflict();
      throw error;
    }
  },

  async list(query: AppointmentListQuery) {
    const where: Prisma.AppointmentWhereInput = {
      ...(query.status && { status: query.status }),
      ...((query.from || query.to) && {
        startsAt: {
          ...(query.from && { gte: new Date(query.from) }),
          ...(query.to && { lt: new Date(query.to) }),
        },
      }),
      ...(query.search && {
        OR: [
          { customerName: { contains: query.search, mode: 'insensitive' } },
          { phone: { contains: query.search } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.appointment.findMany({
        where,
        orderBy: { startsAt: 'asc' },
        skip,
        take: query.limit,
      }),
      prisma.appointment.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getById(id: string) {
    const appointment = await prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new AppError(404, 'NOT_FOUND', 'La cita solicitada no existe.');
    return appointment;
  },

  async update(id: string, input: UpdateAppointmentInput) {
    const startsAt = input.startsAt ? parseAndValidateAppointmentStart(input.startsAt) : undefined;

    try {
      return await prisma.appointment.update({
        where: { id },
        data: {
          ...(input.customerName !== undefined && { customerName: input.customerName }),
          ...(input.phone !== undefined && { phone: input.phone }),
          ...(input.email !== undefined && { email: input.email }),
          ...(startsAt && { startsAt, endsAt: appointmentEnd(startsAt) }),
        },
      });
    } catch (error: unknown) {
      if (isUniqueConflict(error)) throwSlotConflict();
      throw error;
    }
  },

  async setStatus(id: string, status: AppointmentStatus) {
    const current = await this.getById(id);

    if (current.status === status) return current;
    if (current.status === AppointmentStatus.COMPLETED && status === AppointmentStatus.CANCELLED) {
      throw new AppError(409, 'INVALID_STATUS', 'Una cita completada no se puede cancelar.');
    }

    try {
      return await prisma.appointment.update({ where: { id }, data: { status } });
    } catch (error: unknown) {
      if (isUniqueConflict(error)) throwSlotConflict();
      throw error;
    }
  },
};
