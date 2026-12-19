import { PrismaUserRepository } from '../../src/modules/auth/user.repository';

const data = { email: 'a@b.co', passwordHash: 'h', fullName: 'Ann', birthDate: new Date('2000-01-01') };
const repoWith = (user: object) => new PrismaUserRepository({ user } as never);

describe('PrismaUserRepository', () => {
    it('finds users by email and id', async () => {
        const findUnique = jest.fn().mockResolvedValue(null);
        const repo = repoWith({ findUnique });
        await repo.findByEmail('a@b.co');
        await repo.findById('1');
        expect(findUnique).toHaveBeenNthCalledWith(1, { where: { email: 'a@b.co' } });
        expect(findUnique).toHaveBeenNthCalledWith(2, { where: { id: '1' } });
    });

    it('turns a unique violation into 409', async () => {
        const repo = repoWith({ create: jest.fn().mockRejectedValue({ code: 'P2002' }) });
        await expect(repo.createPatient(data)).rejects.toMatchObject({ status: 409 });
    });

    it('passes other errors through', async () => {
        const repo = repoWith({ create: jest.fn().mockRejectedValue(new Error('down')) });
        await expect(repo.createPatient(data)).rejects.toThrow('down');
    });
});