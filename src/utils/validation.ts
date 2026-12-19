import { z } from 'zod';

export const idSchema = z.uuid();

export const pageSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    order: z.enum(['asc', 'desc']).default('asc'),
    search: z.string().trim().max(100).optional(),
});