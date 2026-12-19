import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { idSchema } from '../../utils/validation';
import type { AuthService } from '../auth/auth.service';
import { clinicQuerySchema, createClinicSchema, updateClinicSchema } from './clinic.schemas';
import type { ClinicService } from './clinic.service';

export function clinicRouter(clinics: ClinicService, auth: AuthService) {
    const router = Router();
    const adminOnly = [authenticate(auth), authorize('ADMIN')];

    router.get('/', async (req, res) => {
        res.json(await clinics.list(clinicQuerySchema.parse(req.query)));
    });
    router.get('/:id', async (req, res) => {
        res.json(await clinics.get(idSchema.parse(req.params.id)));
    });
    router.post('/', ...adminOnly, async (req, res) => {
        res.status(201).json(await clinics.create(createClinicSchema.parse(req.body)));
    });
    router.patch('/:id', ...adminOnly, async (req, res) => {
        const id = idSchema.parse(req.params.id);
        res.json(await clinics.update(id, updateClinicSchema.parse(req.body)));
    });
    router.delete('/:id', ...adminOnly, async (req, res) => {
        await clinics.delete(idSchema.parse(req.params.id));
        res.status(204).end();
    });
    return router;
}