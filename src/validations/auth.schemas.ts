import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Ingresa un correo válido.').max(255),
  password: z.string().min(8, 'La contraseña es obligatoria.').max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;
