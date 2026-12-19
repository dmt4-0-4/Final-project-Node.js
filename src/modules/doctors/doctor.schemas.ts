import { z } from 'zod';
import { pageSchema } from '../../utils/validation';

const fields = {
    fullName: z.string().trim().min(2).max(100),
    specialization: z.string().trim().min(2).max(100),
    clinicIds: z
        .array(z.uuid())
        .min(1)
        .refine((ids) => new Set(ids).size === ids.length, 'Duplicate clinic'),
};

export const createDoctorSchema = z.strictObject({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    password: z
        .string()
        .min(8)
        .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long'),
    ...fields,
});

export const updateDoctorSchema = z
    .strictObject(fields)
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const doctorQuerySchema = pageSchema.extend({
    sort: z.enum(['fullName', 'specialization']).default('fullName'),
    specialization: z.string().trim().max(100).optional(),
    clinicId: z.uuid().optional(),
});

export type CreateDoctor = z.infer<typeof createDoctorSchema>;
export type UpdateDoctor = z.infer<typeof updateDoctorSchema>;
export type DoctorQuery = z.infer<typeof doctorQuerySchema>;