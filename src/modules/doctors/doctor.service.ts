import bcrypt from 'bcrypt';
import { AppError } from '../../utils/errors';
import type { DoctorRepository } from './doctor.repository';
import type { CreateDoctor, DoctorQuery, UpdateDoctor } from './doctor.schemas';

type DoctorRow = NonNullable<Awaited<ReturnType<DoctorRepository['findById']>>>;

const toDto = ({ id, fullName, specialization, clinics }: DoctorRow) => ({
    id,
    fullName,
    specialization,
    clinics: clinics.map((link) => link.clinic),
});

export class DoctorService {
    constructor(private readonly doctors: DoctorRepository) {}

    async list(query: DoctorQuery) {
        const { items, total } = await this.doctors.findMany(query);
        return { items: items.map(toDto), total, page: query.page, limit: query.limit };
    }

    async get(id: string) {
        return toDto(await this.find(id));
    }

    async create({ password, ...data }: CreateDoctor) {
        const passwordHash = await bcrypt.hash(password, 12);
        return toDto(await this.doctors.create({ ...data, passwordHash }));
    }

    async update(id: string, data: UpdateDoctor) {
        return toDto(await this.doctors.update(id, data));
    }

    async delete(id: string) {
        const doctor = await this.find(id);
        await this.doctors.delete(doctor.userId);
    }

    private async find(id: string) {
        const doctor = await this.doctors.findById(id);
        if (!doctor) throw new AppError(404, 'Doctor not found');
        return doctor;
    }
}