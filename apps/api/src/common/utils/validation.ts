import type { ValidationError } from 'class-validator';

export interface FieldError {
  field: string;
  message: string;
}

/** Aplana los errores anidados de class-validator a pares campo/mensaje. */
export function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {}).map((message) => ({ field, message }));
    const children = flattenValidationErrors(error.children ?? [], field);
    return [...own, ...children];
  });
}
