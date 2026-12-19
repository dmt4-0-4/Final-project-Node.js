import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { AppError } from '../../utils/errors';
import { handlePrisma } from '../../utils/prismaError';
import type { AppointmentQuery, CreateAppointment, UpdateAppointment } from './appointment.schemas';

export type Status = 'SCHEDULED' | 'COMPLETED' | 'CANCELED';
export type NewAppointment = CreateAppointment & { patientId: string };
export interface Scope {
    patientId?: string;
    doctorId?: string;
}

const include = {
    doctor: { select: { id: true, fullName: true, specialization: true } },
    patient: { select: { id: true, fullName: true } },
    clinic: { select: { id: true, name: true, address: true } },
} satisfies Prisma.AppointmentInclude;

async function guardSlot<T>(query: PromiseLike<T>): Promise<T> {
    try {
        return await query;
    } catch (err) {
        if ((err as { code?: string }).code === 'P2002') {
            throw new AppError(409, 'This time slot is already taken');
        }
        throw err;
    }
}

export class AppointmentRepository {
    constructor(private readonly prisma: PrismaClient) {}

    findPatientByUserId(userId: string) {
        return this.prisma.patient.findUnique({ where: { userId } });
    }

    findDoctorByUserId(userId: string) {
        return this.prisma.doctor.findUnique({ where: { userId } });
    }

    async findMany(query: AppointmentQuery, scope: Scope) {
        const { page, limit, sort, order, search, status, doctorId, clinicId, from, to } = query;
        const where: Prisma.AppointmentWhereInput = {
            status,
            doctorId,
            clinicId,
            startsAt: { gte: from, lte: to },
            OR: search
                ? [
                    { reason: { contains: search, mode: 'insensitive' } },
                    { doctor: { fullName: { contains: search, mode: 'insensitive' } } },
                ]
                : undefined,
            AND: [scope],
        };
        const [items, total] = await this.prisma.$transaction([
            this.prisma.appointment.findMany({
                where,
                include,
                orderBy: { [sort]: order },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.appointment.count({ where }),
        ]);
        return { items, total };
    }

    findById(id: string) {
        return this.prisma.appointment.findUnique({ where: { id }, include });
    }

    create(data: NewAppointment) {
        return guardSlot(
            this.prisma.$transaction(async (tx) => {
                const { doctorId, clinicId, patientId } = data;
                const link = await tx.doctorClinic.findUnique({
                    where: { doctorId_clinicId: { doctorId, clinicId } },
                });
                if (!link) throw new AppError(422, 'The doctor does not work at this clinic');
                if (!(await tx.patient.findUnique({ where: { id: patientId } }))) {
                    throw new AppError(422, 'Patient not found');
                }
                return tx.appointment.create({ data, include });
            }),
        );
    }

    updateScheduled(id: string, data: UpdateAppointment & { status?: Status }) {
        return guardSlot(
            handlePrisma(
                this.prisma.appointment.update({ where: { id, status: 'SCHEDULED' }, data, include }),
            ),
        );
    }

    delete(id: string) {
        return handlePrisma(this.prisma.appointment.delete({ where: { id } }));
    }
}