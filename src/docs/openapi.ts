import { z } from 'zod';
import * as appointments from '../modules/appointments/appointment.schemas';
import * as auth from '../modules/auth/auth.schemas';
import * as clinics from '../modules/clinics/clinic.schemas';
import * as doctors from '../modules/doctors/doctor.schemas';
import * as prescriptions from '../modules/prescriptions/prescription.schemas';

const json = (schema: z.ZodType) => z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });

interface Options {
  body?: z.ZodType;
  query?: z.ZodObject;
  roles?: string;
  status?: number;
}

function operation(tag: string, summary: string, path: string, options: Options) {
    const { body, query, roles, status = 200 } = options;
    const pathParams = path.includes('{id}')
        ? [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }]
        : [];
    const queryParams = Object.entries(query?.shape ?? {}).map(([name, schema]) => ({
        name,
        in: 'query',
        required: false,
        schema: json(schema as z.ZodType),
    }));
    return {
        tags: [tag],
        summary,
        description: roles ? `Roles: ${roles}` : 'Public',
        security: roles ? [{ bearerAuth: [] }] : [],
        parameters: [...pathParams, ...queryParams],
        requestBody: body && {
            required: true,
            content: { 'application/json': { schema: json(body) } },
        },
        responses: {
            [status]: { description: 'Success' },
            ...((body || query || pathParams.length) && { 400: { description: 'Validation failed' } }),
            ...(roles && { 401: { description: 'Not authenticated' }, 403: { description: 'Forbidden' } }),
            ...(pathParams.length && { 404: { description: 'Not found' } }),
        },
    };
}

type Route = [method: string, path: string, tag: string, summary: string, options?: Options];
const any = 'ADMIN, DOCTOR, PATIENT';

const routes: Route[] = [
        ['get', '/health', 'System', 'Health check'],
        ['post', '/api/auth/register', 'Auth', 'Register a patient', { body: auth.registerSchema, status: 201 }],
        ['post', '/api/auth/login', 'Auth', 'Log in', { body: auth.loginSchema }],
        ['get', '/api/auth/me', 'Auth', 'Current user', { roles: any }],
        ['get', '/api/clinics', 'Clinics', 'List clinics', { query: clinics.clinicQuerySchema }],
        ['post', '/api/clinics', 'Clinics', 'Create a clinic', { body: clinics.createClinicSchema, roles: 'ADMIN', status: 201 }],
        ['get', '/api/clinics/{id}', 'Clinics', 'Get a clinic'],
        ['patch', '/api/clinics/{id}', 'Clinics', 'Update a clinic', { body: clinics.updateClinicSchema, roles: 'ADMIN' }],
        ['delete', '/api/clinics/{id}', 'Clinics', 'Delete a clinic', { roles: 'ADMIN', status: 204 }],
        ['get', '/api/doctors', 'Doctors', 'List doctors', { query: doctors.doctorQuerySchema }],
        ['post', '/api/doctors', 'Doctors', 'Create a doctor', { body: doctors.createDoctorSchema, roles: 'ADMIN', status: 201 }],
        ['get', '/api/doctors/{id}', 'Doctors', 'Get a doctor'],
        ['patch', '/api/doctors/{id}', 'Doctors', 'Update a doctor', { body: doctors.updateDoctorSchema, roles: 'ADMIN' }],
        ['delete', '/api/doctors/{id}', 'Doctors', 'Delete a doctor', { roles: 'ADMIN', status: 204 }],
        ['get', '/api/appointments', 'Appointments', 'List appointments', { query: appointments.appointmentQuerySchema, roles: any }],
        ['post', '/api/appointments', 'Appointments', 'Book an appointment', { body: appointments.createAppointmentSchema, roles: 'ADMIN, PATIENT', status: 201 }],
        ['get', '/api/appointments/{id}', 'Appointments', 'Get an appointment', { roles: any }],
        ['patch', '/api/appointments/{id}', 'Appointments', 'Reschedule', { body: appointments.updateAppointmentSchema, roles: any }],
        ['post', '/api/appointments/{id}/cancel', 'Appointments', 'Cancel', { roles: any }],
        ['post', '/api/appointments/{id}/complete', 'Appointments', 'Complete', { roles: 'ADMIN, DOCTOR' }],
        ['delete', '/api/appointments/{id}', 'Appointments', 'Delete', { roles: 'ADMIN', status: 204 }],
        ['get', '/api/prescriptions', 'Prescriptions', 'List prescriptions', { query: prescriptions.prescriptionQuerySchema, roles: any }],
        ['post', '/api/prescriptions', 'Prescriptions', 'Create a prescription', { body: prescriptions.createPrescriptionSchema, roles: 'DOCTOR', status: 201 }],
        ['get', '/api/prescriptions/{id}', 'Prescriptions', 'Get a prescription', { roles: any }],
        ['patch', '/api/prescriptions/{id}', 'Prescriptions', 'Update a prescription', { body: prescriptions.updatePrescriptionSchema, roles: 'DOCTOR' }],
        ['delete', '/api/prescriptions/{id}', 'Prescriptions', 'Delete a prescription', { roles: 'ADMIN', status: 204 }],
];

const paths: Record<string, Record<string, unknown>> = {};
for (const [method, path, tag, summary, options = {}] of routes) {
    (paths[path] ??= {})[method] = operation(tag, summary, path, options);
}

export const openapi = {
    openapi: '3.1.0',
    info: { title: 'Healthcare Appointment API', version: '1.0.0' },
    components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    paths,
};