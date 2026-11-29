import { Transform } from 'class-transformer';

/**
 * Recorta antes de validar: sin esto, un texto en blanco supera `MinLength` y el
 * servicio lo guarda vacío. Los valores no textuales pasan intactos al validador.
 */
export const Trim = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));
