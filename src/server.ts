import { createApp } from './app';
import { loadEnv } from './config/env';
import { AppointmentRepository } from './modules/appointments/appointment.repository';
import { AppointmentService } from './modules/appointments/appointment.service';
import { AuthService } from './modules/auth/auth.service';
import { PrismaUserRepository } from './modules/auth/user.repository';
import { ClinicRepository } from './modules/clinics/clinic.repository';
import { ClinicService } from './modules/clinics/clinic.service';
import { DoctorRepository } from './modules/doctors/doctor.repository';
import { DoctorService } from './modules/doctors/doctor.service';
import { PrescriptionRepository } from './modules/prescriptions/prescription.repository';
import { PrescriptionService } from './modules/prescriptions/prescription.service';
import { connectMongo } from './db/mongo';
import { createPrisma } from './db/postgres';
import { HealthService } from './modules/health/health.service';
import { createLogger } from './utils/logger';

async function main() {
    const env = loadEnv();
    const logger = createLogger(env);
    const prisma = createPrisma(env.DATABASE_URL);
    const mongo = await connectMongo(env.MONGO_URL);

    const healthService = new HealthService(
        {
            postgres: () => prisma.$queryRaw`SELECT 1`,
            mongo: async () => {
                if (!mongo.db) throw new Error('not connected');
                await mongo.db.admin().ping();
            },
        },
        2000,
        logger,
    );

    const authService = new AuthService(new PrismaUserRepository(prisma), env.JWT_SECRET);

    const clinicService = new ClinicService(new ClinicRepository(prisma));
    const doctorService = new DoctorService(new DoctorRepository(prisma));
    const appointmentService = new AppointmentService(new AppointmentRepository(prisma));
    const prescriptionService = new PrescriptionService(
        new PrescriptionRepository(),
        appointmentService,
    );
    const deps = {
        env,
        logger,
        healthService,
        authService,
        clinicService,
        doctorService,
        appointmentService,
        prescriptionService,
    };

    const server = createApp(deps).listen(env.PORT, () =>
        logger.info(`Listening on port ${env.PORT}`),
    );

    let closing = false;
    const shutdown = (signal: string) => {
        if (closing) return;
        closing = true;
        logger.info({ signal }, 'Shutting down');
        setTimeout(() => process.exit(1), 10_000).unref();
        server.close(async () => {
            await Promise.allSettled([prisma.$disconnect(), mongo.close()]);
            process.exit(0);
        });
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});