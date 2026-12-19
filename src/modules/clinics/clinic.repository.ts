import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { handlePrisma } from '../../utils/prismaError';
import type { ClinicQuery, CreateClinic, UpdateClinic } from './clinic.schemas';

export class ClinicRepository {
    constructor(private readonly prisma: PrismaClient) {}

    async findMany({ page, limit, sort, order, search }: ClinicQuery) {
        const where: Prisma.ClinicWhereInput = search
            ? {
                OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { address: { contains: search, mode: 'insensitive' } },
                ],
            }
            : {};
        const [items, total] = await this.prisma.$transaction([
            this.prisma.clinic.findMany({
                where,
                orderBy: { [sort]: order },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.clinic.count({ where }),
        ]);
        return { items, total };
    }

    findById(id: string) {
        return this.prisma.clinic.findUnique({ where: { id } });
    }

    create(data: CreateClinic) {
        return handlePrisma(this.prisma.clinic.create({ data }));
    }

    update(id: string, data: UpdateClinic) {
        return handlePrisma(this.prisma.clinic.update({ where: { id }, data }));
    }

    delete(id: string) {
        return handlePrisma(this.prisma.clinic.delete({ where: { id } }));
    }
}