import {
  ForbiddenException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { User } from '../users/users.repository';
import { UsersService } from '../users/users.service';
import type { AuthenticatedSession } from './auth.service';
import { CREDENTIAL_REPOSITORY, type CredentialRepository } from './credentials.repository';
import type { ChangePasswordDto, UpdateProfileDto } from './dto';
import { PasswordHasher } from './password-hasher';
import { SESSION_REPOSITORY, type SessionRepository } from './sessions.repository';

const NOT_OWN_ACCOUNT = 'Solo puedes modificar tu propia cuenta';

/** Lo que cada persona cambia de su propia cuenta (011). */
@Injectable()
export class AccountService {
  constructor(
    private readonly users: UsersService,
    @Inject(CREDENTIAL_REPOSITORY) private readonly credentials: CredentialRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  /** Solo el nombre: correo y rol no se cambian por esta vía (FR-002). */
  async updateProfile(
    session: AuthenticatedSession,
    userId: string,
    { name }: UpdateProfileDto,
  ): Promise<User> {
    this.requireOwner(session, userId);
    return this.users.update(userId, { name });
  }

  async changePassword(
    session: AuthenticatedSession,
    userId: string,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    this.requireOwner(session, userId);
    const credential = await this.credentials.findByUserId(userId);
    const matches =
      !!credential && (await this.hasher.verify(currentPassword, credential.passwordHash));
    if (!matches) {
      // `422` y no `401`: la sesión sigue siendo válida (D2).
      throw new UnprocessableEntityException({
        message: 'La petición contiene campos inválidos',
        errors: [{ field: 'currentPassword', message: 'La contraseña actual no es correcta' }],
      });
    }

    await this.credentials.save({ userId, passwordHash: await this.hasher.hash(newPassword) });
    await this.sessions.removeOthers(userId, session.tokenHash);
  }

  private requireOwner({ user }: AuthenticatedSession, userId: string): void {
    if (user.id !== userId) throw new ForbiddenException(NOT_OWN_ACCOUNT);
  }
}
