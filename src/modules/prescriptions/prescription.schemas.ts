import { z } from 'zod';
import { pageSchema } from '../../utils/validation';

const medication = z.strictObject({
    name: z.string().trim().min(1).max(200),
    dosage: z.string().trim().min(1).max(100),
    frequency: z.string().trim().min(1).max(100),
    durationDays: z.number().int().min(1).max(365),
});

const fields = {
    medications: z.array(medication).min(1).max(20),
    notes: z.string().trim().max(2000).optional(),
};

export const createPrescriptionSchema = z.strictObject({ appointmentId: z.uuid(), ...fields });

export const updatePrescriptionSchema = z
    .strictObject(fields)
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const prescriptionQuerySchema = pageSchema.extend({
    sort: z.enum(['createdAt', 'updatedAt']).default('createdAt'),
    appointmentId: z.uuid().optional(),
});

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export type CreatePrescription = z.infer<typeof createPrescriptionSchema>;
export type UpdatePrescription = z.infer<typeof updatePrescriptionSchema>;
export type PrescriptionQuery = z.infer<typeof prescriptionQuerySchema>;