import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';

/** Crea el primer administrador solo si la configuración lo pide (sin valores por defecto). */
@Injectable()
export class AdminSeeder implements OnModuleInit {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) return;

    await this.auth.ensureAdmin({ email, password, name: 'Administrador' });
  }
}
