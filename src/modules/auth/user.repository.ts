import type { PrismaClient } from '../../generated/prisma/client';
import { AppError } from '../../utils/errors';

export type Role = 'ADMIN' | 'DOCTOR' | 'PATIENT';

export interface UserRecord {
    id: string;
    email: string;
    passwordHash: string;
    role: Role;
}

export interface NewPatient {
    email: string;
    passwordHash: string;
    fullName: string;
    birthDate: Date;
    phone?: string;
}

export interface UserRepository {
    findByEmail(email: string): Promise<UserRecord | null>;
    findById(id: string): Promise<UserRecord | null>;
    createPatient(data: NewPatient): Promise<UserRecord>;
}

export class PrismaUserRepository implements UserRepository {
    constructor(private readonly prisma: PrismaClient) {}

    findByEmail(email: string) {
        return this.prisma.user.findUnique({ where: { email } });
    }

    findById(id: string) {
        return this.prisma.user.findUnique({ where: { id } });
    }

    async createPatient({ email, passwordHash, fullName, birthDate, phone }: NewPatient) {
        try {
            return await this.prisma.user.create({
                data: { email, passwordHash, patient: { create: { fullName, birthDate, phone } } },
            });
        } catch (err) {
            if ((err as { code?: string }).code === 'P2002') {
                throw new AppError(409, 'Email is already registered');
        }
        throw err;
        }
    }
}