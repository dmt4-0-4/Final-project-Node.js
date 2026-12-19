import pino from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import { AuthService } from '../../src/modules/auth/auth.service';
import { HealthService, type Check } from '../../src/modules/health/health.service';

const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://x',
    MONGO_URL: 'mongodb://x',
    JWT_SECRET: 'a'.repeat(32),
});

const build = (check: Check) =>
    createApp({
        env,
        logger: pino({ level: 'silent' }),
        authService: new AuthService({} as never, env.JWT_SECRET),
        clinicService: {} as never,
        doctorService: {} as never,
        appointmentService: {} as never,
        prescriptionService: {} as never,
        healthService: new HealthService({ db: check }, 50),
    });

describe('app', () => {
    it('returns 200 when dependencies are up', async () => {
        const res = await request(build(async () => 1)).get('/health');
        expect(res.status).toBe(200);
        expect(res.body.dependencies.db).toBe('up');
    });

    it('returns 503 when a dependency fails', async () => {
        const res = await request(build(() => Promise.reject(new Error('x')))).get('/health');
        expect(res.status).toBe(503);
    });

    it('returns 503 when a dependency hangs', async () => {
        const res = await request(build(() => new Promise(() => {}))).get('/health');
        expect(res.status).toBe(503);
    });

    it('returns 404 for unknown routes', async () => {
        const res = await request(build(async () => 1)).get('/nope');
        expect(res.status).toBe(404);
    });

    it('returns 400 for malformed JSON', async () => {
        const res = await request(build(async () => 1))
            .post('/api/x')
            .set('Content-Type', 'application/json')
            .send('{bad');
        expect(res.status).toBe(400);
    });
});