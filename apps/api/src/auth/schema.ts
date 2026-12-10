import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const registrationSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(15).max(128),
  })
  .strict();
export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(128),
  })
  .strict();
