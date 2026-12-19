import { z } from 'zod';
import { pageSchema } from '../../utils/validation';

export const createClinicSchema = z.strictObject({
    name: z.string().trim().min(2).max(150),
    address: z.string().trim().min(5).max(250),
    phone: z.string().trim().min(5).max(20).optional(),
});

export const updateClinicSchema = createClinicSchema
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const clinicQuerySchema = pageSchema.extend({
    sort: z.enum(['name', 'address']).default('name'),
});

export type CreateClinic = z.infer<typeof createClinicSchema>;
export type UpdateClinic = z.infer<typeof updateClinicSchema>;
export type ClinicQuery = z.infer<typeof clinicQuerySchema>;