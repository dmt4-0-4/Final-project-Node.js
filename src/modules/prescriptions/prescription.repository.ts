import type { Scope } from '../appointments/appointment.repository';
import { PrescriptionModel } from './prescription.model';
import type { PrescriptionQuery, UpdatePrescription } from './prescription.schemas';

export interface NewPrescription extends UpdatePrescription {
    appointmentId: string;
    patientId: string;
    doctorId: string;
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class PrescriptionRepository {
  constructor(private readonly model = PrescriptionModel) {}

  async findMany(query: PrescriptionQuery, scope: Scope) {
        const { page, limit, sort, order, search, appointmentId } = query;
        const filter = {
            ...scope,
            ...(appointmentId && { appointmentId }),
            ...(search && { 'medications.name': { $regex: escapeRegex(search), $options: 'i' } }),
        };
        const [items, total] = await Promise.all([
            this.model
                .find(filter)
                .sort({ [sort]: order })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            this.model.countDocuments(filter),
        ]);
        return { items, total };
    }

    findById(id: string) {
        return this.model.findById(id).lean();
    }

    create(data: NewPrescription) {
        return this.model.create(data);
    }

    update(id: string, data: UpdatePrescription) {
        return this.model.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }).lean();
    }

    delete(id: string) {
        return this.model.findByIdAndDelete(id);
    }
}