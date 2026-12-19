import { AppError } from '../../utils/errors';
import type { AuthUser } from '../auth/auth.service';
import type { AppointmentRepository, Scope } from './appointment.repository';
import type { AppointmentQuery, CreateAppointment, UpdateAppointment } from './appointment.schemas';

const PATIENT_NOTICE_MS = 2 * 60 * 60 * 1000;

export class AppointmentService {
    constructor(private readonly appointments: AppointmentRepository) {}

    async list(user: AuthUser, query: AppointmentQuery) {
        const scope = await this.scopeFor(user);
        const { items, total } = await this.appointments.findMany(query, scope);
        return { items, total, page: query.page, limit: query.limit };
    }

    async get(user: AuthUser, id: string) {
        const appointment = await this.appointments.findById(id);
        const scope = await this.scopeFor(user);
        if (
            !appointment ||
            (scope.patientId && appointment.patientId !== scope.patientId) ||
            (scope.doctorId && appointment.doctorId !== scope.doctorId)
        ) {
            throw new AppError(404, 'Appointment not found');
        }
        return appointment;
    }

    async create(user: AuthUser, data: CreateAppointment) {
        if (user.role === 'DOCTOR') throw new AppError(403, 'Doctors cannot book appointments');
        this.assertFuture(data.startsAt);
        const patientId = user.role === 'ADMIN' ? data.patientId : (await this.scopeFor(user)).patientId;
        if (!patientId) throw new AppError(422, 'patientId is required');
        return this.appointments.create({ ...data, patientId });
    }

    async update(user: AuthUser, id: string, data: UpdateAppointment) {
        const appointment = await this.getScheduled(user, id);
        this.assertNotice(user, appointment.startsAt);
        if (data.startsAt) this.assertFuture(data.startsAt);
        return this.appointments.updateScheduled(id, data);
    }

    async cancel(user: AuthUser, id: string) {
        const appointment = await this.getScheduled(user, id);
        this.assertNotice(user, appointment.startsAt);
        return this.appointments.updateScheduled(id, { status: 'CANCELED' });
    }

    async complete(user: AuthUser, id: string) {
        const appointment = await this.getScheduled(user, id);
        if (appointment.startsAt.getTime() > Date.now()) {
            throw new AppError(422, 'The appointment has not started yet');
        }
        return this.appointments.updateScheduled(id, { status: 'COMPLETED' });
    }

    async delete(id: string) {
        const appointment = await this.appointments.findById(id);
        if (!appointment) throw new AppError(404, 'Appointment not found');
        if (appointment.status === 'COMPLETED') {
            throw new AppError(409, 'Completed appointments are medical history and cannot be deleted');
        }
        await this.appointments.delete(id);
    }

    private async getScheduled(user: AuthUser, id: string) {
        const appointment = await this.get(user, id);
        if (appointment.status !== 'SCHEDULED') {
            throw new AppError(409, 'Only scheduled appointments can be changed');
        }
        return appointment;
    }

    private assertFuture(date: Date) {
        if (date.getTime() <= Date.now()) throw new AppError(422, 'Time must be in the future');
    }

    private assertNotice(user: AuthUser, startsAt: Date) {
        if (user.role === 'PATIENT' && startsAt.getTime() - Date.now() < PATIENT_NOTICE_MS) {
            throw new AppError(422, 'Changes are allowed at least 2 hours before the appointment');
        }
    }

    async scopeFor(user: AuthUser): Promise<Scope> {
        if (user.role === 'ADMIN') return {};
        if (user.role === 'PATIENT') {
            const patient = await this.appointments.findPatientByUserId(user.id);
            if (patient) return { patientId: patient.id };
        }
        if (user.role === 'DOCTOR') {
            const doctor = await this.appointments.findDoctorByUserId(user.id);
            if (doctor) return { doctorId: doctor.id };
        }
        throw new AppError(403, 'Profile not found');
    }
}