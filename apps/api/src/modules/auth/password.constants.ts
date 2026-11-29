export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Límite estricto de registro y login (10 por minuto y origen). */
export const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };
