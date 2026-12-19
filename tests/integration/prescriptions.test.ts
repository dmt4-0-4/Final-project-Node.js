import jwt from 'jsonwebtoken';
import pino from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import { AuthService } from '../../src/modules/auth/auth.service';
import { HealthService } from '../../src/modules/health/health.service';
import { PrescriptionRepository } from '../../src/modules/prescriptions/prescription.repository';
import { PrescriptionService } from '../../src/modules/prescriptions/prescription.service';

const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://x',
    MONGO_URL: 'mongodb://x',
    JWT_SECRET: 'a'.repeat(32),
});

const uuid = '3f2b8c1e-9a4d-4c7b-8e2f-1a5d6c7b8e9f';
const id = 'a'.repeat(24);
const stored = { _id: id, appointmentId: uuid, patientId: 'p1', doctorId: 'd1' };
const medications = [{ name: 'Ibuprofen', dosage: '200 mg', frequency: 'daily', durationDays: 3 }];
const body = { appointmentId: uuid, medications };

function setup({ status = 'COMPLETED', found = stored as object | null } = {}) {
    const chain = (value: unknown) => {
        const query = {
            sort: () => query,
            skip: () => query,
            limit: () => query,
            lean: async () => value,
        };
        return query;
    };
    const model = {
        find: jest.fn(() => chain([stored])),
        countDocuments: jest.fn().mockResolvedValue(1),
        findById: jest.fn(() => chain(found)),
        create: jest.fn().mockResolvedValue(stored),
        findByIdAndUpdate: jest.fn(() => chain(stored)),
        findByIdAndDelete: jest.fn().mockResolvedValue(found),
    };
    const appointments = {
        scopeFor: jest.fn(async (user: { role: string }) =>
            user.role === 'PATIENT' ? { patientId: 'p1' } : user.role === 'DOCTOR' ? { doctorId: 'd1' } : {},
        ),
        get: jest.fn().mockResolvedValue({ status, patientId: 'p1', doctorId: 'd1' }),
    };
    const app = createApp({
        env,
        logger: pino({ level: 'silent' }),
        healthService: new HealthService({}),
        authService: new AuthService({} as never, env.JWT_SECRET),
        clinicService: {} as never,
        doctorService: {} as never,
        appointmentService: {} as never,
        prescriptionService: new PrescriptionService(
            new PrescriptionRepository(model as never),
            appointments as never,
        ),
    });
    const call = (role: string, method: 'get' | 'post' | 'patch' | 'delete', path = '') =>
        request(app)
            [method](`/api/prescriptions${path}`)
            .set('Authorization', `Bearer ${jwt.sign({ role }, env.JWT_SECRET, { subject: 'u1' })}`);
    return { call, model };
}

describe('prescriptions', () => {
    it('lists only own records and escapes the search text', async () => {
        const { call, model } = setup();
        const res = await call('PATIENT', 'get', `?search=a.b&appointmentId=${uuid}`);
        expect(res.body.total).toBe(1);
        expect(model.countDocuments).toHaveBeenCalledWith({
            patientId: 'p1',
            appointmentId: uuid,
            'medications.name': { $regex: 'a\\.b', $options: 'i' },
        });
    });

    it("hides another patient's prescription", async () => {
        const { call } = setup({ found: { ...stored, patientId: 'other' } });
        expect((await call('PATIENT', 'get', `/${id}`)).status).toBe(404);
    });

    it('lets a doctor create and update, taking ids from the appointment', async () => {
        const { call, model } = setup();
        expect((await call('DOCTOR', 'post').send(body)).status).toBe(201);
        expect(model.create).toHaveBeenCalledWith({ ...body, patientId: 'p1', doctorId: 'd1' });
        expect((await call('DOCTOR', 'patch', `/${id}`).send({ notes: 'Rest' })).status).toBe(200);
    });

    it('requires a completed appointment', async () => {
        const { call } = setup({ status: 'SCHEDULED' });
        expect((await call('DOCTOR', 'post').send(body)).status).toBe(422);
    });

    it('forbids patients to write and validates input', async () => {
        const { call } = setup();
        expect((await call('PATIENT', 'post').send(body)).status).toBe(403);
        expect((await call('DOCTOR', 'post').send({ ...body, medications: [] })).status).toBe(400);
        expect((await call('DOCTOR', 'get', '/123')).status).toBe(400);
    });

    it('lets an admin delete', async () => {
        expect((await setup().call('ADMIN', 'delete', `/${id}`)).status).toBe(204);
        expect((await setup({ found: null }).call('ADMIN', 'delete', `/${id}`)).status).toBe(404);
    });
});