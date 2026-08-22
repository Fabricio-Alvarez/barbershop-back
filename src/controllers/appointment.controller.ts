import { AppointmentStatus } from '@prisma/client';
import type { Request, Response } from 'express';

import { appointmentService } from '../services/appointment.service.js';
import type {
  AppointmentListQuery,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from '../validations/appointment.schemas.js';

export const appointmentController = {
  async availability(request: Request, response: Response) {
    const { weekStart } = request.query as { weekStart: string };
    const result = await appointmentService.getAvailability(weekStart);
    response.status(200).json({ data: result });
  },

  async create(request: Request, response: Response) {
    const appointment = await appointmentService.create(request.body as CreateAppointmentInput);
    response.status(201).json({
      data: appointment,
      message: 'Tu cita quedó confirmada.',
    });
  },

  async list(request: Request, response: Response) {
    const result = await appointmentService.list(request.query as unknown as AppointmentListQuery);
    response.status(200).json({ data: result });
  },

  async getById(request: Request, response: Response) {
    const appointment = await appointmentService.getById(request.params.id as string);
    response.status(200).json({ data: appointment });
  },

  async update(request: Request, response: Response) {
    const appointment = await appointmentService.update(
      request.params.id as string,
      request.body as UpdateAppointmentInput,
    );
    response.status(200).json({ data: appointment, message: 'Cita actualizada.' });
  },

  async setStatus(request: Request, response: Response) {
    const { status } = request.body as { status: AppointmentStatus };
    const appointment = await appointmentService.setStatus(request.params.id as string, status);
    response.status(200).json({ data: appointment, message: 'Estado actualizado.' });
  },

  async cancel(request: Request, response: Response) {
    const appointment = await appointmentService.setStatus(
      request.params.id as string,
      AppointmentStatus.CANCELLED,
    );
    response.status(200).json({ data: appointment, message: 'Cita cancelada.' });
  },
};
