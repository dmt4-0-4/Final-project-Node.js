import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { idSchema } from '../../utils/validation';
import type { AuthService } from '../auth/auth.service';
import {
    appointmentQuerySchema,
    createAppointmentSchema,
    updateAppointmentSchema,
} from './appointment.schemas';
import type { AppointmentService } from './appointment.service';

export function appointmentRouter(appointments: AppointmentService, auth: AuthService) {
    const router = Router();
    router.use(authenticate(auth));

    router.get('/', async (req, res) => {
        res.json(await appointments.list(res.locals.user, appointmentQuerySchema.parse(req.query)));
    });
    router.get('/:id', async (req, res) => {
        res.json(await appointments.get(res.locals.user, idSchema.parse(req.params.id)));
    });
    router.post('/', async (req, res) => {
        const data = createAppointmentSchema.parse(req.body);
        res.status(201).json(await appointments.create(res.locals.user, data));
    });
    router.patch('/:id', async (req, res) => {
        const id = idSchema.parse(req.params.id);
        const data = updateAppointmentSchema.parse(req.body);
        res.json(await appointments.update(res.locals.user, id, data));
    });
    router.post('/:id/cancel', async (req, res) => {
        res.json(await appointments.cancel(res.locals.user, idSchema.parse(req.params.id)));
    });
    router.post('/:id/complete', authorize('DOCTOR', 'ADMIN'), async (req, res) => {
        res.json(await appointments.complete(res.locals.user, idSchema.parse(req.params.id)));
    });
    router.delete('/:id', authorize('ADMIN'), async (req, res) => {
        await appointments.delete(idSchema.parse(req.params.id));
        res.status(204).end();
    });
    return router;
}