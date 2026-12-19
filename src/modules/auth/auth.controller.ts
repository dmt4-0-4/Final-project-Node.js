import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate } from '../../middleware/auth';
import { loginSchema, registerSchema } from './auth.schemas';
import type { AuthService } from './auth.service';

export function authRouter(auth: AuthService) {
    const router = Router();
    const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });
    
    router.post('/register', limiter, async (req, res) => {
        res.status(201).json(await auth.register(registerSchema.parse(req.body)));
    });

    router.post('/login', limiter, async (req, res) => {
        res.json(await auth.login(loginSchema.parse(req.body)));
    });

    router.get('/me', authenticate(auth), async (_req, res) => {
        res.json(await auth.getProfile(res.locals.user.id));
    });

    return router;
}