import { Router } from 'express';
import type { HealthService } from './health.service';

export function healthRouter(service: HealthService) {
    const router = Router();
    router.get('/', async (_req, res) => {
        const result = await service.status();
        res.status(result.status === 'ok' ? 200 : 503).json(result);
    });
    return router;
}