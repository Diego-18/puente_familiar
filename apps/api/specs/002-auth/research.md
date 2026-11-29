# Decisiones

| Decisión | Elegida | Rechazada y motivo |
| --- | --- | --- |
| Sesión | Token opaco de 32 bytes; se guarda su SHA-256 | JWT: requiere dependencias y secreto, y revocarlo exige estado |
| Transporte | `Authorization: Bearer` | Cookie: exige protección CSRF y aún no hay web |
| Hash | `scrypt` N=2^15, r=8, p=3 (OWASP Password Storage) | argon2/bcrypt: dependencias. N=2^17: 128 MB por intento |
| Autorización | Guard global que deniega por defecto; `@Public()` y `@Roles()` | Guard por controlador: un olvido deja una ruta abierta |
| Rol | Se relee del repositorio en cada petición | Copiarlo en la sesión: los cambios no surtirían efecto |
| Primer administrador | `ADMIN_EMAIL` y `ADMIN_PASSWORD`, sin valores por defecto | Primer registrado como admin: cualquiera podría adelantarse |
| Duración | `SESSION_TTL_SECONDS`, 28800 (8 h) | — |
