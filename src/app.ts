import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import pinoHttp from 'pino-http';
import type { Logger } from 'pino';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './docs/openapi';
import type { Env } from './config/env';
import { errorHandler, notFound } from './middleware/errorHandler';
import { healthRouter } from './modules/health/health.controller';
import { appointmentRouter } from './modules/appointments/appointment.controller';
import type { AppointmentService } from './modules/appointments/appointment.service';
import { authRouter } from './modules/auth/auth.controller';
import type { AuthService } from './modules/auth/auth.service';
import { clinicRouter } from './modules/clinics/clinic.controller';
import type { ClinicService } from './modules/clinics/clinic.service';
import { doctorRouter } from './modules/doctors/doctor.controller';
import type { DoctorService } from './modules/doctors/doctor.service';
import { prescriptionRouter } from './modules/prescriptions/prescription.controller';
import type { PrescriptionService } from './modules/prescriptions/prescription.service';
import type { HealthService } from './modules/health/health.service';

export interface AppDeps {
    env: Env;
    logger: Logger;
    healthService: HealthService;
    authService: AuthService;
    clinicService: ClinicService;
    doctorService: DoctorService;
    appointmentService: AppointmentService;
    prescriptionService: PrescriptionService;
}

export function createApp({ env, logger, healthService, authService, clinicService, doctorService, appointmentService, prescriptionService }: AppDeps) {
    const app = express();
    app.set('trust proxy', 1);
    app.use(pinoHttp({ logger }));
    app.use(helmet());
    app.use(cors({ origin: env.CORS_ORIGIN.split(',') }));
    app.use(express.json({ limit: '100kb' }));

    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));
    app.use('/health', healthRouter(healthService));
    app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));
    app.use('/api/auth', authRouter(authService));
    app.use('/api/clinics', clinicRouter(clinicService, authService));
    app.use('/api/doctors', doctorRouter(doctorService, authService));
    app.use('/api/appointments', appointmentRouter(appointmentService, authService));
    app.use('/api/prescriptions', prescriptionRouter(prescriptionService, authService));

    app.use(notFound);
    app.use(errorHandler);
    return app;
}
