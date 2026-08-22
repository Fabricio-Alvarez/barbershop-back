import bcrypt from 'bcryptjs';
import { z } from 'zod';

import { prisma } from '../config/prisma.js';

const seedSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).default('Administrador'),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email(),
  ADMIN_PASSWORD: z.string().min(12),
});

async function seed() {
  const env = seedSchema.parse(process.env);
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  await prisma.admin.upsert({
    where: { email: env.ADMIN_EMAIL },
    update: { name: env.ADMIN_NAME, passwordHash },
    create: { name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, passwordHash },
  });
  console.info(`Admin seed completed for ${env.ADMIN_EMAIL}`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
