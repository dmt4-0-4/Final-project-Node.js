import type { Logger } from 'pino';

export type Check = () => Promise<unknown>;

export class HealthService {
    constructor(
        private readonly checks: Record<string, Check>,
        private readonly timeoutMs = 2000,
        private readonly logger?: Logger,
    ) {}

    async status() {
        const entries = await Promise.all(
            Object.entries(this.checks).map(async ([name, check]) => {
                let timer: NodeJS.Timeout | undefined;
                try {
                    await Promise.race([
                        check(),
                        new Promise((_, reject) => {
                            timer = setTimeout(() => reject(new Error('timeout')), this.timeoutMs);
                        }),
                    ]);
                    return [name, 'up'] as const;
                } catch (err) {
                    this.logger?.warn({ dependency: name, err }, 'Health check failed');
                    return [name, 'down'] as const;
                } finally {
                    clearTimeout(timer);
                }
            }),
        );
        const ok = entries.every(([, state]) => state === 'up');
        return { status: ok ? 'ok' : 'degraded', dependencies: Object.fromEntries(entries) };
    }
}