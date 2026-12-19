import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import type { AuthService } from '../auth/auth.service';
import {
    createPrescriptionSchema,
    objectIdSchema,
    prescriptionQuerySchema,
    updatePrescriptionSchema,
} from './prescription.schemas';
import type { PrescriptionService } from './prescription.service';

export function prescriptionRouter(prescriptions: PrescriptionService, auth: AuthService) {
    const router = Router();
    router.use(authenticate(auth));

    router.get('/', async (req, res) => {
        res.json(await prescriptions.list(res.locals.user, prescriptionQuerySchema.parse(req.query)));
    });
    router.get('/:id', async (req, res) => {
        res.json(await prescriptions.get(res.locals.user, objectIdSchema.parse(req.params.id)));
    });
    router.post('/', authorize('DOCTOR'), async (req, res) => {
        const data = createPrescriptionSchema.parse(req.body);
        res.status(201).json(await prescriptions.create(res.locals.user, data));
    });
    router.patch('/:id', authorize('DOCTOR'), async (req, res) => {
        const id = objectIdSchema.parse(req.params.id);
        const data = updatePrescriptionSchema.parse(req.body);
        res.json(await prescriptions.update(res.locals.user, id, data));
    });
    router.delete('/:id', authorize('ADMIN'), async (req, res) => {
        await prescriptions.delete(objectIdSchema.parse(req.params.id));
        res.status(204).end();
    });
    return router;
}