import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../../modules/auth/password.constants';

/**
 * Esquema único de configuración. La app falla en el arranque si una variable
 * obligatoria no es válida (fail-fast), en lugar de fallar en tiempo de ejecución.
 */
/** Una variable declarada sin valor (`CLAVE=`) equivale a no declararla. */
const optionalValue = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    API_PREFIX: z.string().min(1).default('api/v1'),
    CORS_ORIGINS: z.string().default('*'),
    THROTTLE_TTL: z.coerce.number().int().positive().default(60),
    THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
    BODY_LIMIT: z.string().min(1).default('1mb'),
    LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug', 'verbose']).default('info'),
    SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(28_800),
    ADMIN_EMAIL: optionalValue(z.string().email().max(254)),
    ADMIN_PASSWORD: optionalValue(z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH)),
    DATABASE_URL: optionalValue(
      z.string().regex(/^postgres(ql)?:\/\//, 'debe ser una URL de PostgreSQL'),
    ),
  })
  .refine((env) => env.NODE_ENV !== 'production' || Boolean(env.DATABASE_URL), {
    path: ['DATABASE_URL'],
    message: 'DATABASE_URL es obligatoria en producción',
  })
  .refine((env) => Boolean(env.ADMIN_EMAIL) === Boolean(env.ADMIN_PASSWORD), {
    path: ['ADMIN_EMAIL'],
    message: 'ADMIN_EMAIL y ADMIN_PASSWORD deben definirse juntas',
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(raíz)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Configuración de entorno inválida:\n${details}`);
  }

  return result.data;
}
