import { loadEnv } from '../../src/config/env';

const valid = { DATABASE_URL: 'postgres://x', MONGO_URL: 'mongodb://x', JWT_SECRET: 'a'.repeat(32) };

describe('loadEnv', () => {
    it('applies defaults', () => {
        expect(loadEnv(valid).PORT).toBe(3000);
    });

    it('rejects a short JWT secret', () => {
        expect(() => loadEnv({ ...valid, JWT_SECRET: 'short' })).toThrow('JWT_SECRET');
    });
});