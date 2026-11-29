import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DOCUMENT_USAGE_PORT, type DocumentUsagePort } from './document-usage.port';
import { documentTaken, parseIdentityDocument, type DocumentInput } from './identity-document';
import {
  DuplicateDocumentError,
  USER_REPOSITORY,
  type User,
  type UserRepository,
} from './users.repository';

const USER_NOT_FOUND = 'No existe un usuario con el id indicado';

@Injectable()
export class UserDocumentService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly repository: UserRepository,
    @Inject(DOCUMENT_USAGE_PORT) private readonly usage: DocumentUsagePort,
  ) {}

  /** Registra el documento propio, o lo corrige si no está en uso (009, FR-007). */
  async setOwnDocument(sessionUserId: string, userId: string, input: DocumentInput): Promise<User> {
    if (sessionUserId !== userId) {
      throw new ForbiddenException('Solo puedes modificar tu propio documento');
    }
    const document = parseIdentityDocument(input);

    const user = await this.repository.findById(userId);
    if (!user) throw new NotFoundException(USER_NOT_FOUND);

    const current = user.document;
    if (current) {
      // PUT idempotente: repetir el documento vigente no es una corrección.
      const unchanged =
        current.country === document.country &&
        current.documentType === document.documentType &&
        current.documentNumber === document.documentNumber;
      if (unchanged) return user;

      if (await this.usage.isInUse(userId, current)) {
        throw new ConflictException('No se puede corregir un documento que está en uso');
      }
    }

    try {
      const updated = await this.repository.setDocument(userId, document);
      if (!updated) throw new NotFoundException(USER_NOT_FOUND);
      return updated;
    } catch (error) {
      if (error instanceof DuplicateDocumentError) throw documentTaken();
      throw error;
    }
  }
}
