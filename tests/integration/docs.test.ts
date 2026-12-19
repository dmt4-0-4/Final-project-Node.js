import { openapi } from '../../src/docs/openapi';

describe('openapi', () => {
    it('describes the main endpoints and their security', () => {
        expect(openapi.paths['/api/appointments']).toHaveProperty('get');
        expect(openapi.paths['/api/appointments']).toHaveProperty('post');
        expect(openapi.paths['/api/clinics']?.post).toMatchObject({ security: [{ bearerAuth: [] }] });
        expect(openapi.paths['/api/clinics']?.get).toMatchObject({ security: [] });
    });
});