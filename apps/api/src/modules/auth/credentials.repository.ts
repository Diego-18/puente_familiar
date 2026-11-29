import { Injectable } from '@nestjs/common';

export const CREDENTIAL_REPOSITORY = Symbol('CREDENTIAL_REPOSITORY');

export interface Credential {
  userId: string;
  passwordHash: string;
}

export interface CredentialRepository {
  save(credential: Credential): Promise<void>;
  findByUserId(userId: string): Promise<Credential | null>;
}

@Injectable()
export class InMemoryCredentialRepository implements CredentialRepository {
  private readonly credentials = new Map<string, Credential>();

  async save(credential: Credential): Promise<void> {
    this.credentials.set(credential.userId, { ...credential });
  }

  async findByUserId(userId: string): Promise<Credential | null> {
    const credential = this.credentials.get(userId);
    return credential ? { ...credential } : null;
  }
}
