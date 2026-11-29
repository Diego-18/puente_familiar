import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import type { IdentityDocument } from '../../common/documents/document-catalog';
import { parseIdentityDocument } from '../users/identity-document';
import type { User, UserRole } from '../users/users.repository';
import { UsersService } from '../users/users.service';
import { CREDENTIAL_REPOSITORY, type CredentialRepository } from './credentials.repository';
import type { AccountDto, LoginDto, RegisterDto } from './dto';
import { PasswordHasher } from './password-hasher';
import { SESSION_REPOSITORY, type SessionRepository } from './sessions.repository';

export interface AuthenticatedSession {
  user: User;
  tokenHash: string;
  expiresAt: string;
}

const DEFAULT_SESSION_TTL_SECONDS = 28_800;

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    @Inject(CREDENTIAL_REPOSITORY) private readonly credentials: CredentialRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    private readonly hasher: PasswordHasher,
    private readonly config: ConfigService,
  ) {}

  /** Registro abierto: el rol nunca lo elige quien se registra. */
  async register(dto: RegisterDto): Promise<User> {
    // Se valida antes de crear nada: un documento inválido no deja rastro.
    return this.createAccount(dto, 'member', parseIdentityDocument(dto));
  }

  /** El primer administrador se crea sin documento (009, FR-011). */
  async ensureAdmin(dto: AccountDto): Promise<void> {
    if (await this.users.findByEmail(dto.email)) return;
    await this.createAccount(dto, 'admin');
  }

  async login({ email, password }: LoginDto) {
    const user = await this.users.findByEmail(email);
    const credential = user ? await this.credentials.findByUserId(user.id) : null;
    // Se verifica siempre contra algún hash: el tiempo de respuesta no debe
    // revelar si el correo existe.
    const matches = await this.hasher.verify(
      password,
      credential?.passwordHash ?? (await this.getDummyHash()),
    );

    if (!user || !credential || !matches) {
      throw new UnauthorizedException('Credenciales no válidas');
    }

    const accessToken = randomBytes(32).toString('base64url');
    const ttl = this.config.get<number>('SESSION_TTL_SECONDS') ?? DEFAULT_SESSION_TTL_SECONDS;
    const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    await this.sessions.save({ tokenHash: this.digest(accessToken), userId: user.id, expiresAt });

    return { accessToken, expiresAt, user };
  }

  /** Relee el usuario: borrados y cambios de rol surten efecto de inmediato. */
  async authenticate(accessToken: string): Promise<AuthenticatedSession | null> {
    const tokenHash = this.digest(accessToken);
    const session = await this.sessions.findByTokenHash(tokenHash);
    if (!session) return null;

    const user =
      Date.parse(session.expiresAt) > Date.now() ? await this.users.findById(session.userId) : null;
    if (!user) {
      await this.sessions.remove(tokenHash);
      return null;
    }

    return { user, tokenHash, expiresAt: session.expiresAt };
  }

  logout(tokenHash: string): Promise<void> {
    return this.sessions.remove(tokenHash);
  }

  private async createAccount(
    { email, name, password }: AccountDto,
    role: UserRole,
    document?: IdentityDocument,
  ): Promise<User> {
    // El hash (lento) se calcula antes, para no separar el alta de su credencial.
    const passwordHash = await this.hasher.hash(password);
    const user = await this.users.create({ email, name, role }, document);
    try {
      await this.credentials.save({ userId: user.id, passwordHash });
    } catch (error) {
      // Sin credencial la cuenta no podría iniciar sesión y ocuparía el correo.
      await this.users.remove(user.id);
      throw error;
    }
    return user;
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash(randomBytes(32).toString('base64url'));
    return this.dummyHash;
  }

  private digest(token: string): string {
    return createHash('sha256').update(token).digest('base64url');
  }
}
