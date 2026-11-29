import { Injectable } from '@nestjs/common';

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');

export interface Session {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}

export interface SessionRepository {
  save(session: Session): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  remove(tokenHash: string): Promise<void>;
  /** Cierra las sesiones de la cuenta salvo la indicada (011, FR-005). */
  removeOthers(userId: string, keepTokenHash: string): Promise<void>;
}

@Injectable()
export class InMemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, Session>();

  async save(session: Session): Promise<void> {
    this.removeExpired();
    this.sessions.set(session.tokenHash, { ...session });
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const session = this.sessions.get(tokenHash);
    return session ? { ...session } : null;
  }

  async remove(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  async removeOthers(userId: string, keepTokenHash: string): Promise<void> {
    for (const [tokenHash, session] of this.sessions) {
      if (session.userId === userId && tokenHash !== keepTokenHash) this.sessions.delete(tokenHash);
    }
  }

  // Evita que las sesiones abandonadas se acumulen en memoria.
  private removeExpired(): void {
    const now = Date.now();
    for (const [tokenHash, session] of this.sessions) {
      if (Date.parse(session.expiresAt) <= now) this.sessions.delete(tokenHash);
    }
  }
}
