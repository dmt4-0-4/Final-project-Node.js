import jwt from 'jsonwebtoken';
import pino from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import { AppointmentRepository } from '../../src/modules/appointments/appointment.repository';
import { AppointmentService } from '../../src/modules/appointments/appointment.service';
import { AuthService } from '../../src/modules/auth/auth.service';
import { HealthService } from '../../src/modules/health/health.service';

const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://x',
    MONGO_URL: 'mongodb://x',
    JWT_SECRET: 'a'.repeat(32),
});

const id = '3f2b8c1e-9a4d-4c7b-8e2f-1a5d6c7b8e9f';
const slot = (hours: number) => {
    const half = 30 * 60 * 1000;
    return new Date(Math.ceil((Date.now() + hours * 3600_000) / half) * half);
};
const row = (over: object = {}) => ({
    id,
    patientId: 'p1',
    doctorId: 'd1',
    status: 'SCHEDULED',
    startsAt: slot(48),
    ...over,
});

function setup(current = row()) {
    const prisma = {
        patient: { findUnique: jest.fn().mockResolvedValue({ id: 'p1' }) },
        doctor: { findUnique: jest.fn().mockResolvedValue({ id: 'd1' }) },
        doctorClinic: { findUnique: jest.fn().mockResolvedValue({}) },
        appointment: {
        findMany: jest.fn().mockResolvedValue([current]),
        findUnique: jest.fn().mockResolvedValue(current),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue(current),
        update: jest.fn().mockResolvedValue(current),
        delete: jest.fn().mockResolvedValue(current),
        },
        $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((arg) =>
        typeof arg === 'function' ? arg(prisma) : Promise.all(arg),
    );
    const app = createApp({
        env,
        logger: pino({ level: 'silent' }),
        healthService: new HealthService({}),
        authService: new AuthService({} as never, env.JWT_SECRET),
        clinicService: {} as never,
        doctorService: {} as never,
        appointmentService: new AppointmentService(new AppointmentRepository(prisma as never)),
        prescriptionService: {} as never,
    });
    const as = (role: string) => {
        const header = `Bearer ${jwt.sign({ role }, env.JWT_SECRET, { subject: 'u1' })}`;
        return {
            get: (url: string) => request(app).get(url).set('Authorization', header),
            post: (url: string) => request(app).post(url).set('Authorization', header),
            patch: (url: string) => request(app).patch(url).set('Authorization', header),
            delete: (url: string) => request(app).delete(url).set('Authorization', header),
        };
    };
    return { prisma, as };
}

const url = '/api/appointments';
const body = { doctorId: id, clinicId: id, startsAt: slot(48).toISOString(), reason: 'Headache' };

describe('appointments', () => {
    it('limits a patient to their own records', async () => {
        const { as, prisma } = setup();
        const res = await as('PATIENT').get(`${url}?search=head&status=SCHEDULED`);
        expect(res.body.total).toBe(1);
        expect(prisma.appointment.findMany.mock.calls[0][0].where.AND).toEqual([{ patientId: 'p1' }]);
    });

    it("hides another patient's appointment", async () => {
        const { as } = setup(row({ patientId: 'other' }));
        expect((await as('PATIENT').get(`${url}/${id}`)).status).toBe(404);
    });

    it('books for the logged-in patient, ignoring a foreign patientId', async () => {
        const { as, prisma } = setup();
        const res = await as('PATIENT').post(url).send({ ...body, patientId: id });
        expect(res.status).toBe(201);
        expect(prisma.appointment.create.mock.calls[0][0].data.patientId).toBe('p1');
    });

    it.each([
        ['a time in the past', { startsAt: slot(-48).toISOString() }, 422],
        ['a time between slots', { startsAt: '2099-01-01T10:15:00Z' }, 400],
    ])('rejects %s', async (_name, over, status) => {
        const res = await setup().as('PATIENT').post(url).send({ ...body, ...over });
        expect(res.status).toBe(status);
    });

    it('rejects a doctor who does not work at the clinic', async () => {
        const { as, prisma } = setup();
        prisma.doctorClinic.findUnique.mockResolvedValue(null);
        expect((await as('PATIENT').post(url).send(body)).status).toBe(422);
    });

    it('returns 409 for a taken slot', async () => {
        const { as, prisma } = setup();
        prisma.appointment.create.mockRejectedValue({ code: 'P2002' });
        expect((await as('PATIENT').post(url).send(body)).status).toBe(409);
    });

    it('forbids a late cancellation by a patient but not by the doctor', async () => {
        const { as } = setup(row({ startsAt: slot(0.5) }));
        expect((await as('PATIENT').post(`${url}/${id}/cancel`)).status).toBe(422);
        expect((await as('DOCTOR').post(`${url}/${id}/cancel`)).status).toBe(200);
    });

    it('completes only a started appointment', async () => {
        expect((await setup().as('DOCTOR').post(`${url}/${id}/complete`)).status).toBe(422);
        const past = setup(row({ startsAt: slot(-48) }));
        expect((await past.as('DOCTOR').post(`${url}/${id}/complete`)).status).toBe(200);
        expect((await past.as('PATIENT').post(`${url}/${id}/complete`)).status).toBe(403);
    });

    it('reschedules, and refuses to change a canceled one', async () => {
        const change = { startsAt: slot(72).toISOString() };
        expect((await setup().as('PATIENT').patch(`${url}/${id}`).send(change)).status).toBe(200);
        const canceled = setup(row({ status: 'CANCELED' }));
        expect((await canceled.as('PATIENT').patch(`${url}/${id}`).send(change)).status).toBe(409);
    });

    it('lets only an admin delete, and keeps completed records', async () => {
        expect((await setup().as('PATIENT').delete(`${url}/${id}`)).status).toBe(403);
        expect((await setup().as('ADMIN').delete(`${url}/${id}`)).status).toBe(204);
        const done = setup(row({ status: 'COMPLETED' }));
        expect((await done.as('ADMIN').delete(`${url}/${id}`)).status).toBe(409);
    });
});