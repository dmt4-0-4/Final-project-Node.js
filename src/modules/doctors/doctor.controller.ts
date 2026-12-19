import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { idSchema } from '../../utils/validation';
import type { AuthService } from '../auth/auth.service';
import { doctorQuerySchema, createDoctorSchema, updateDoctorSchema } from './doctor.schemas';
import type { DoctorService } from './doctor.service';

export function doctorRouter(doctors: DoctorService, auth: AuthService) {
    const router = Router();
    const adminOnly = [authenticate(auth), authorize('ADMIN')];

    router.get('/', async (req, res) => {
        res.json(await doctors.list(doctorQuerySchema.parse(req.query)));
    });
    router.get('/:id', async (req, res) => {
        res.json(await doctors.get(idSchema.parse(req.params.id)));
    });
    router.post('/', ...adminOnly, async (req, res) => {
        res.status(201).json(await doctors.create(createDoctorSchema.parse(req.body)));
    });
    router.patch('/:id', ...adminOnly, async (req, res) => {
        const id = idSchema.parse(req.params.id);
        res.json(await doctors.update(id, updateDoctorSchema.parse(req.body)));
    });
    router.delete('/:id', ...adminOnly, async (req, res) => {
        await doctors.delete(idSchema.parse(req.params.id));
        res.status(204).end();
    });
    return router;
}