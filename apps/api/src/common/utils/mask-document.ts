const VISIBLE = 4;

/** Solo deja ver los últimos cuatro caracteres; nunca el número entero. */
export function maskDocumentNumber(value: string): string {
  return `****${value.length > VISIBLE ? value.slice(-VISIBLE) : ''}`;
}
