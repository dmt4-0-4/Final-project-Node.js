import type { RequestHandler } from 'express';
import type { AuthService } from '../modules/auth/auth.service';
import type { Role } from '../modules/auth/user.repository';
import { AppError } from '../utils/errors';

export function authenticate(auth: AuthService): RequestHandler {
    return (req, res, next) => {
        const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
        if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Authentication required');
        res.locals.user = auth.verifyToken(token);
        next();
    };
}

export function authorize(...roles: Role[]): RequestHandler {
    return (_req, res, next) => {
        if (!roles.includes(res.locals.user?.role)) throw new AppError(403, 'Forbidden');
        next();
    };
}