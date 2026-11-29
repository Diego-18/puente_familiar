/** Hasta dos iniciales, para reconocer personas y fondos (004, FR-004). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((word) => word[0]!.toUpperCase()).join('') || '?'
}

/** Tono estable por nombre: la misma persona siempre tiene el mismo color. */
export const avatarTone = (name: string) =>
  // Mezcla por posición: una suma simple agrupaba nombres distintos en un solo color.
  [...name].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 9973, 7) % 5
