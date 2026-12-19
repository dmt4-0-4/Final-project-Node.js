import pino from 'pino';
import type { Env } from '../config/env';

export function createLogger(env: Pick<Env, 'LOG_LEVEL' | 'NODE_ENV'>) {
    return pino({
        level: env.LOG_LEVEL,
        redact: ['req.headers.authorization', 'req.headers.cookie'],
        transport: env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
    });
}