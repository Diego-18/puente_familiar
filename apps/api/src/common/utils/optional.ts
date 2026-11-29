import { ValidateIf } from 'class-validator';

/** Opcional que no admite `null`: solo se omite la validación si no se envía. */
export const Optional = () => ValidateIf((_object, value) => value !== undefined);
