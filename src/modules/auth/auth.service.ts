import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { AppError } from '../../utils/errors';
import type { LoginInput, RegisterInput } from './auth.schemas';
import type { Role, UserRecord, UserRepository } from './user.repository';

export interface AuthUser {
  id: string;
  role: Role;
}

const publicUser = ({ id, email, role }: UserRecord) => ({ id, email, role });

export class AuthService {
    constructor(
        private readonly users: UserRepository,
        private readonly jwtSecret: string,
    ) {}

    async register({ password, birthDate, ...data }: RegisterInput) {
        if (await this.users.findByEmail(data.email)) {
            throw new AppError(409, 'Email is already registered');
        }
        const user = await this.users.createPatient({
            ...data,
            birthDate: new Date(birthDate),
            passwordHash: await bcrypt.hash(password, 12),
        });
        return publicUser(user);
    }

    async login({ email, password }: LoginInput) {
        const user = await this.users.findByEmail(email);
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            throw new AppError(401, 'Invalid email or password');
        }
        const token = jwt.sign({ role: user.role }, this.jwtSecret, {
            subject: user.id,
            expiresIn: '1h',
            algorithm: 'HS256',
        });
        return { token, user: publicUser(user) };
    }

    verifyToken(token: string): AuthUser {
        try {
            const payload = jwt.verify(token, this.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
            return { id: payload.sub as string, role: payload.role as Role };
        } catch {
            throw new AppError(401, 'Invalid or expired token');
        }
    }

    async getProfile(id: string) {
        const user = await this.users.findById(id);
        if (!user) throw new AppError(404, 'User not found');
        return publicUser(user);
    }
}