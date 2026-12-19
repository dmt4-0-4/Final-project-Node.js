import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { handlePrisma } from '../../utils/prismaError';
import type { CreateDoctor, DoctorQuery, UpdateDoctor } from './doctor.schemas';

export type NewDoctor = Omit<CreateDoctor, 'password'> & { passwordHash: string };

const include = { clinics: { include: { clinic: true } } } satisfies Prisma.DoctorInclude;

export class DoctorRepository {
    constructor(private readonly prisma: PrismaClient) {}

    async findMany({ page, limit, sort, order, search, specialization, clinicId }: DoctorQuery) {
        const where: Prisma.DoctorWhereInput = {
            fullName: search ? { contains: search, mode: 'insensitive' } : undefined,
            specialization: specialization ? { equals: specialization, mode: 'insensitive' } : undefined,
            clinics: clinicId ? { some: { clinicId } } : undefined,
        };
        const [items, total] = await this.prisma.$transaction([
            this.prisma.doctor.findMany({
                where,
                include,
                orderBy: { [sort]: order },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.doctor.count({ where }),
        ]);
        return { items, total };
    }

    findById(id: string) {
        return this.prisma.doctor.findUnique({ where: { id }, include });
    }

    create({ email, passwordHash, fullName, specialization, clinicIds }: NewDoctor) {
        return handlePrisma(
            this.prisma.$transaction(async (tx) => {
                const user = await tx.user.create({ data: { email, passwordHash, role: 'DOCTOR' } });
                return tx.doctor.create({
                    data: {
                        userId: user.id,
                        fullName,
                        specialization,
                        clinics: { create: clinicIds.map((clinicId) => ({ clinicId })) },
                    },
                    include,
                });
            }),
        );
    }

    update(id: string, { clinicIds, ...data }: UpdateDoctor) {
        return handlePrisma(
            this.prisma.doctor.update({
                where: { id },
                data: {
                    ...data,
                    clinics: clinicIds && {
                        deleteMany: {},
                        create: clinicIds.map((clinicId) => ({ clinicId })),
                    },
                },
                include,
            }),
        );
    }

    delete(userId: string) {
        return handlePrisma(this.prisma.user.delete({ where: { id: userId } }));
    }
}