import { AppError } from '../../utils/errors';
import type { ClinicRepository } from './clinic.repository';
import type { ClinicQuery, CreateClinic, UpdateClinic } from './clinic.schemas';

export class ClinicService {
    constructor(private readonly clinics: ClinicRepository) {}

    async list(query: ClinicQuery) {
        const { items, total } = await this.clinics.findMany(query);
        return { items, total, page: query.page, limit: query.limit };
    }

    async get(id: string) {
        const clinic = await this.clinics.findById(id);
        if (!clinic) throw new AppError(404, 'Clinic not found');
        return clinic;
    }

    create(data: CreateClinic) {
        return this.clinics.create(data);
    }

    update(id: string, data: UpdateClinic) {
        return this.clinics.update(id, data);
    }

    async delete(id: string) {
        await this.clinics.delete(id);
    }
}