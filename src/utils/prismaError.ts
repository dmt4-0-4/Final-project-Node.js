import { AppError } from './errors';

const known: Record<string, [number, string]> = {
    P2002: [409, 'Such a record already exists'],
    P2003: [409, 'Related record is missing or still in use'],
    P2025: [404, 'Record not found'],
};

export async function handlePrisma<T>(query: PromiseLike<T>): Promise<T> {
    try {
        return await query;
    } catch (err) {
        const match = known[(err as { code?: string }).code ?? ''];
        if (match) throw new AppError(...match);
        throw err;
    }
}