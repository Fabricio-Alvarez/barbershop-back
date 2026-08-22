import { AppointmentStatus } from '@prisma/client';
import { z } from 'zod';

import { cleanText } from '../utils/sanitize.js';

const customerName = z.string().transform(cleanText).pipe(z.string().min(2).max(100));
const phone = z
  .string()
  .transform(cleanText)
  .pipe(z.string().regex(/^\+?[0-9 ()-]{7,25}$/, 'Ingresa un teléfono válido.'));
const optionalEmail = z
  .union([z.literal(''), z.string().trim().toLowerCase().email().max(255)])
  .optional()
  .transform((value) => (value === '' ? null : value));

export const createAppointmentSchema = z.object({
  customerName,
  phone,
  email: optionalEmail,
  startsAt: z.string().datetime({ offset: true }),
  confirmed: z.literal(true, { error: 'Debes confirmar que los datos son correctos.' }),
});

export const updateAppointmentSchema = z
  .object({
    customerName: customerName.optional(),
    phone: phone.optional(),
    email: optionalEmail,
    startsAt: z.string().datetime({ offset: true }).optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: 'Envía al menos un campo para actualizar.',
  });

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(AppointmentStatus),
});

export const availabilityQuerySchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.'),
});

export const appointmentListQuerySchema = z
  .object({
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
    status: z.enum(AppointmentStatus).optional(),
    search: z.string().transform(cleanText).pipe(z.string().max(100)).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    (value) =>
      !value.from || !value.to || new Date(value.from).getTime() < new Date(value.to).getTime(),
    {
      message: 'El rango de fechas no es válido.',
      path: ['to'],
    },
  );

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentInput = z.infer<typeof updateAppointmentSchema>;
export type AppointmentListQuery = z.infer<typeof appointmentListQuerySchema>;
