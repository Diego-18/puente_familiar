/** Evita que un mismo documento escrito de dos formas cuente como dos distintos. */
export function normalizeDocumentNumber(value: string): string {
  return value.replace(/[\s.-]/g, '').toUpperCase();
}
