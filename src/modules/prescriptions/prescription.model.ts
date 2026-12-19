import { model, Schema, type InferSchemaType } from 'mongoose';

const medicationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    dosage: { type: String, required: true, trim: true, maxlength: 100 },
    frequency: { type: String, required: true, trim: true, maxlength: 100 },
    durationDays: { type: Number, required: true, min: 1, max: 365, validate: Number.isInteger },
  },
  { _id: false },
);

const prescriptionSchema = new Schema(
    {
        appointmentId: { type: String, required: true },
        patientId: { type: String, required: true },
        doctorId: { type: String, required: true },
        medications: {
            type: [medicationSchema],
            validate: {
                validator: (items: unknown[]) => items.length > 0,
                message: 'At least one medication is required',
            },
        },
        notes: { type: String, maxlength: 2000 },
    },
    { timestamps: true, strict: 'throw' },
);

prescriptionSchema.index({ appointmentId: 1 });
prescriptionSchema.index({ patientId: 1, createdAt: -1 });
prescriptionSchema.index({ doctorId: 1, createdAt: -1 });

export type Prescription = InferSchemaType<typeof prescriptionSchema>;
export const PrescriptionModel = model('Prescription', prescriptionSchema);