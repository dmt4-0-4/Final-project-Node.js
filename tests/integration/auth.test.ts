import express from 'express';
import jwt from 'jsonwebtoken';
import pino from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import { authenticate, authorize } from '../../src/middleware/auth';
import { errorHandler } from '../../src/middleware/errorHandler';
import { AuthService } from '../../src/modules/auth/auth.service';
import type { UserRecord, UserRepository } from '../../src/modules/auth/user.repository';
import { HealthService } from '../../src/modules/health/health.service';

const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://x',
    MONGO_URL: 'mongodb://x',
    JWT_SECRET: 'a'.repeat(32),
});

function setup() {
    const store: UserRecord[] = [];
    const repo: UserRepository = {
        findByEmail: async (email) => store.find((u) => u.email === email) ?? null,
        findById: async (id) => store.find((u) => u.id === id) ?? null,
        createPatient: async ({ email, passwordHash }) => {
            const user: UserRecord = { id: `u${store.length + 1}`, email, passwordHash, role: 'PATIENT' };
            store.push(user);
            return user;
        },
    };
    const authService = new AuthService(repo, env.JWT_SECRET);
    const app = createApp({
        env,
        logger: pino({ level: 'silent' }),
        healthService: new HealthService({}),
        authService,
        clinicService: {} as never,
        doctorService: {} as never,
        appointmentService: {} as never,
        prescriptionService: {} as never,
    });
    return { app, store, authService };
}

const user = { email: 'ann@example.com', password: 'password123', fullName: 'Ann Lee', birthDate: '2000-05-01' };

describe('auth', () => {
    it('registers, logs in and returns the profile', async () => {
        const { app, store } = setup();
        const created = await request(app).post('/api/auth/register').send(user);
        expect(created.status).toBe(201);
        expect(created.body).not.toHaveProperty('passwordHash');
        expect(store[0]?.passwordHash).not.toBe(user.password);

        const login = await request(app)
            .post('/api/auth/login')
            .send({ email: 'ANN@example.com', password: user.password });
        expect(login.status).toBe(200);

        const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
        expect(me.body.email).toBe(user.email);
    });

    it('rejects a duplicate email', async () => {
        const { app } = setup();
        await request(app).post('/api/auth/register').send(user);
        const res = await request(app).post('/api/auth/register').send(user);
        expect(res.status).toBe(409);
    });

    it('does not let a client choose a role', async () => {
        const res = await request(setup().app).post('/api/auth/register').send({ ...user, role: 'ADMIN' });
        expect(res.status).toBe(400);
    });

    it('rejects a wrong password and an unknown email', async () => {
        const { app } = setup();
        await request(app).post('/api/auth/register').send(user);
        for (const email of [user.email, 'nobody@example.com']) {
            const res = await request(app).post('/api/auth/login').send({ email, password: 'wrong' });
            expect(res.status).toBe(401);
        }
    });

    it('rejects a missing or forged token', async () => {
        const { app } = setup();
        expect((await request(app).get('/api/auth/me')).status).toBe(401);
        const forged = jwt.sign({ role: 'ADMIN' }, 'b'.repeat(32), { subject: 'u1' });
        const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`);
        expect(res.status).toBe(401);
    });

    it('returns 404 when the user no longer exists', async () => {
        const { app } = setup();
        const token = jwt.sign({ role: 'PATIENT' }, env.JWT_SECRET, { subject: 'gone' });
        const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(404);
    });

    it('checks roles', async () => {
        const { authService } = setup();
        const app = express();
        app.get('/admin', authenticate(authService), authorize('ADMIN'), (_req, res) => {
            res.json({ ok: true });
        });
        app.use(errorHandler);
        const call = (role: string) =>
            request(app)
                .get('/admin')
                .set('Authorization', `Bearer ${jwt.sign({ role }, env.JWT_SECRET, { subject: 'u1' })}`);
        expect((await call('PATIENT')).status).toBe(403);
        expect((await call('ADMIN')).status).toBe(200);
    });
});