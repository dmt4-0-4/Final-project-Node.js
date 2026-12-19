import bcrypt from 'bcrypt';
import { loadEnv } from '../src/config/env';
import { createPrisma } from '../src/db/postgres';

async function main() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    const env = loadEnv();
    if (!email || !password || password.length < 8) {
        throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters)');
    }
    const prisma = createPrisma(env.DATABASE_URL);
    try {
        const passwordHash = await bcrypt.hash(password, 12);
        await prisma.user.upsert({
            where: { email },
            update: { role: 'ADMIN', passwordHash },
            create: { email, passwordHash, role: 'ADMIN' },
        });
        console.log(`Admin ready: ${email}`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error((err as Error).message);
    process.exit(1);
});