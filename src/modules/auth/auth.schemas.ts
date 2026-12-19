import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

const password = z
    .string()
    .min(8)
    .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long');

export const registerSchema = z.strictObject({
    email,
    password,
    fullName: z.string().trim().min(2).max(100),
    birthDate: z.iso
        .date()
        .refine((value) => new Date(value) < new Date(), 'Birth date must be in the past'),
    phone: z.string().trim().min(5).max(20).optional(),
});

export const loginSchema = z.strictObject({ email, password: z.string().min(1).max(200) });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;