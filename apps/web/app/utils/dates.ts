/** Fecha corta en el formato local de la persona (002, NFR-002). */
export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(iso))
