import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

export const notFound: RequestHandler = (req, _res, next) => {
    next(new AppError(404, `Route ${req.method} ${req.path} not found`));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    if (err instanceof ZodError) {
        res.status(400).json({ error: 'Validation failed', details: err.issues });
        return;
    }
    if (err instanceof AppError) {
        res.status(err.status).json({ error: err.message, details: err.details });
        return;
    }
    if (typeof err.status === 'number' && err.status >= 400 && err.status < 500) {
        res.status(err.status).json({ error: 'Invalid request' });
        return;
    }
    req.log?.error({ err }, 'Unhandled error');
    res.status(500).json({ error: 'Internal server error' });
};