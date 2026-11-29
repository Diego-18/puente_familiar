import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// OWASP Password Storage: configuración de scrypt de 32 MiB.
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const KEY_LENGTH = 32;

@Injectable()
export class PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await this.derive(password, salt);
    return `${salt.toString('base64url')}:${key.toString('base64url')}`;
  }

  async verify(password: string, stored: string): Promise<boolean> {
    const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'base64url'));
    const candidate = await this.derive(password, salt);
    return key.length === candidate.length && timingSafeEqual(key, candidate);
  }

  private derive(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(password, salt, KEY_LENGTH, COST, (error, key) =>
        error ? reject(error) : resolve(key),
      );
    });
  }
}
