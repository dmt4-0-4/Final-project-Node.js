import { z } from 'zod';
import { pageSchema } from '../../utils/validation';

const startsAt = z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .refine((date) => date.getTime() % (30 * 60 * 1000) === 0, 'Time must be on a 30-minute slot');

const reason = z.string().trim().min(3).max(500);

export const createAppointmentSchema = z.strictObject({
    patientId: z.uuid().optional(),
    doctorId: z.uuid(),
    clinicId: z.uuid(),
    startsAt,
    reason,
});

export const updateAppointmentSchema = z
    .strictObject({ startsAt, reason })
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const appointmentQuerySchema = pageSchema.extend({
    sort: z.enum(['startsAt', 'createdAt', 'status']).default('startsAt'),
    status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELED']).optional(),
    doctorId: z.uuid().optional(),
    clinicId: z.uuid().optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
});

export type CreateAppointment = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointment = z.infer<typeof updateAppointmentSchema>;
export type AppointmentQuery = z.infer<typeof appointmentQuerySchema>;