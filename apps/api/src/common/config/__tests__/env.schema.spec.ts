import { validateEnv } from '../env.schema';

describe('validateEnv · base de datos', () => {
  const DATABASE_URL = 'postgresql://usuario:clave@db.example.com/app';

  it('exige DATABASE_URL en producción (003 FR-005)', () => {
    expect(() => validateEnv({ NODE_ENV: 'production' })).toThrow('DATABASE_URL');
    expect(validateEnv({ NODE_ENV: 'production', DATABASE_URL }).DATABASE_URL).toBe(DATABASE_URL);
  });

  it('permite omitirla fuera de producción, también si queda vacía (003 FR-006)', () => {
    expect(validateEnv({ NODE_ENV: 'development' }).DATABASE_URL).toBeUndefined();
    expect(validateEnv({ NODE_ENV: 'test', DATABASE_URL: '' }).DATABASE_URL).toBeUndefined();
  });

  it('rechaza una URL que no sea de PostgreSQL (003 FR-001)', () => {
    expect(() => validateEnv({ DATABASE_URL: 'https://db.example.com' })).toThrow('DATABASE_URL');
  });
});
