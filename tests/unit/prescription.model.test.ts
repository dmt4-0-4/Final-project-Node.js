import { PrescriptionModel } from '../../src/modules/prescriptions/prescription.model';

const medication = {
    name: 'Ibuprofen',
    dosage: '200mg',
    frequency: 'Twice a day',
    durationDays: 5
};
const base = {
    appointmentId: 'a',
    patientId: 'p',
    doctorId: 'd',
    medications: [medication]
};

describe('Prescription schema', () => {
    it('accepts a valid prescription', async () => {
        await expect(new PrescriptionModel(base).validate()).resolves.toBeUndefined();
    });
    
    it('requires at least one medication', async () => {
        const doc = new PrescriptionModel({ ...base, medications: [] });
        await expect(doc.validate()).rejects.toThrow('At least one medication');
    });
    
    it('rejects a fractional duration', async () => {
        const doc = new PrescriptionModel({ ...base, medications: [{ ...medication, durationDays: 1.5 }] });
        await expect(doc.validate()).rejects.toThrow('durationDays');
    });
});