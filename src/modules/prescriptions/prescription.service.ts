import { AppError } from '../../utils/errors';
import type { AppointmentService } from '../appointments/appointment.service';
import type { AuthUser } from '../auth/auth.service';
import type { PrescriptionRepository } from './prescription.repository';
import type {
    CreatePrescription,
    PrescriptionQuery,
    UpdatePrescription,
} from './prescription.schemas';

export class PrescriptionService {
    constructor(
        private readonly prescriptions: PrescriptionRepository,
        private readonly appointments: AppointmentService,
    ) {}

    async list(user: AuthUser, query: PrescriptionQuery) {
        const scope = await this.appointments.scopeFor(user);
        const { items, total } = await this.prescriptions.findMany(query, scope);
        return { items, total, page: query.page, limit: query.limit };
    }

    async get(user: AuthUser, id: string) {
        const prescription = await this.prescriptions.findById(id);
        const scope = await this.appointments.scopeFor(user);
        if (
            !prescription ||
            (scope.patientId && prescription.patientId !== scope.patientId) ||
            (scope.doctorId && prescription.doctorId !== scope.doctorId)
        ) {
            throw new AppError(404, 'Prescription not found');
        }
        return prescription;
    }

    async create(user: AuthUser, data: CreatePrescription) {
        const appointment = await this.appointments.get(user, data.appointmentId);
        if (appointment.status !== 'COMPLETED') {
            throw new AppError(422, 'Prescriptions are allowed only for completed appointments');
        }
        return this.prescriptions.create({
            ...data,
            patientId: appointment.patientId,
            doctorId: appointment.doctorId,
        });
    }

    async update(user: AuthUser, id: string, data: UpdatePrescription) {
        await this.get(user, id);
        return this.prescriptions.update(id, data);
    }

    async delete(id: string) {
        if (!(await this.prescriptions.delete(id))) {
            throw new AppError(404, 'Prescription not found');
        }
    }
}