import jwt from 'jsonwebtoken';
import pino from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import { AuthService } from '../../src/modules/auth/auth.service';
import { ClinicRepository } from '../../src/modules/clinics/clinic.repository';
import { ClinicService } from '../../src/modules/clinics/clinic.service';
import { DoctorRepository } from '../../src/modules/doctors/doctor.repository';
import { DoctorService } from '../../src/modules/doctors/doctor.service';
import { HealthService } from '../../src/modules/health/health.service';

const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://x',
    MONGO_URL: 'mongodb://x',
    JWT_SECRET: 'a'.repeat(32),
});

const id = '3f2b8c1e-9a4d-4c7b-8e2f-1a5d6c7b8e9f';
const clinic = { id, name: 'City Clinic', address: 'Main street 1', phone: null };
const doctor = { id, userId: 'u1', fullName: 'John Doe', specialization: 'Therapist', clinics: [{ clinic }] };

function setup() {
    const model = (row: object) => ({
        findMany: jest.fn().mockResolvedValue([row]),
        findUnique: jest.fn().mockResolvedValue(row),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue(row),
        update: jest.fn().mockResolvedValue(row),
        delete: jest.fn().mockResolvedValue(row),
    });
    const prisma = {
        clinic: model(clinic),
        doctor: model(doctor),
        user: model({ id: 'u1' }),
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
        clinicService: new ClinicService(new ClinicRepository(prisma as never)),
        doctorService: new DoctorService(new DoctorRepository(prisma as never)),
        appointmentService: {} as never,
        prescriptionService: {} as never,
    });
    return { app, prisma };
}

const bearer = (role: string) =>
    `Bearer ${jwt.sign({ role }, env.JWT_SECRET, { subject: 'u1' })}`;
const admin = bearer('ADMIN');

describe.each([
    ['clinics', { name: 'New Clinic', address: 'Second street 2' }, { name: 'Renamed' }],
    [
        'doctors',
        { email: 'doc@example.com', password: 'password123', fullName: 'Jane Roe', specialization: 'Surgeon', clinicIds: [id] },
        { clinicIds: [id] },
    ],
])('/api/%s', (path, body, patch) => {
    const url = `/api/${path}`;

    it('lists and reads without a token', async () => {
        const { app } = setup();
        const list = await request(app).get(`${url}?search=a&page=2&limit=5&order=desc`);
        expect(list.body).toMatchObject({ total: 1, page: 2, limit: 5 });
        expect((await request(app).get(`${url}/${id}`)).status).toBe(200);
    });

    it('lets an admin create, update and delete', async () => {
        const { app } = setup();
        expect((await request(app).post(url).set('Authorization', admin).send(body)).status).toBe(201);
        expect((await request(app).patch(`${url}/${id}`).set('Authorization', admin).send(patch)).status).toBe(200);
        expect((await request(app).delete(`${url}/${id}`).set('Authorization', admin)).status).toBe(204);
    });

    it('forbids changes for patients', async () => {
        const res = await request(setup().app).post(url).set('Authorization', bearer('PATIENT')).send(body);
        expect(res.status).toBe(403);
    });

    it('validates input', async () => {
        const { app } = setup();
        expect((await request(app).get(`${url}?limit=1000`)).status).toBe(400);
        expect((await request(app).get(`${url}/123`)).status).toBe(400);
        expect((await request(app).patch(`${url}/${id}`).set('Authorization', admin).send({})).status).toBe(400);
    });
});

describe('errors', () => {
    it('returns 404 for a missing record', async () => {
        const { app, prisma } = setup();
        prisma.clinic.findUnique.mockResolvedValue(null as never);
        prisma.doctor.findUnique.mockResolvedValue(null as never);
        expect((await request(app).get(`/api/clinics/${id}`)).status).toBe(404);
        expect((await request(app).get(`/api/doctors/${id}`)).status).toBe(404);
    });

    it('maps database conflicts to 409', async () => {
        const { app, prisma } = setup();
        prisma.clinic.delete.mockRejectedValue({ code: 'P2003' });
        const res = await request(app).delete(`/api/clinics/${id}`).set('Authorization', admin);
        expect(res.status).toBe(409);
    });
});