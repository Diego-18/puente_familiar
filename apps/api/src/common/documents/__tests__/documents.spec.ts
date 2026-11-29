import { maskDocumentNumber } from '../../utils/mask-document';
import { COUNTRIES, DOCUMENT_CATALOG, isAllowedDocumentType } from '../document-catalog';
import { validateDocument } from '../document-format';
import { normalizeDocumentNumber } from '../normalize-document';

describe('catálogo de documentos (FR-002)', () => {
  it('cubre los países de la spec', () => {
    expect(COUNTRIES).toEqual(['CO', 'AR', 'MX', 'BR', 'VE']);
    expect(DOCUMENT_CATALOG.CO).toEqual(['CC', 'CE', 'PASSPORT']);
  });

  it('rechaza combinaciones no admitidas', () => {
    expect(isAllowedDocumentType('CO', 'CC')).toBe(true);
    expect(isAllowedDocumentType('AR', 'CC')).toBe(false);
    expect(isAllowedDocumentType('PE', 'PASSPORT')).toBe(false);
    expect(isAllowedDocumentType('toString', 'PASSPORT')).toBe(false);
  });
});

describe('normalización y enmascarado (FR-003, FR-008)', () => {
  it('quita espacios, puntos y guiones, y pasa a mayúsculas', () => {
    expect(normalizeDocumentNumber('12.345-678 ')).toBe('12345678');
    expect(normalizeDocumentNumber(' ab 12-3.c ')).toBe('AB123C');
  });

  it('deja visibles solo los últimos cuatro caracteres', () => {
    expect(maskDocumentNumber('1023454821')).toBe('****4821');
  });

  it('no muestra nada si el número no supera cuatro caracteres', () => {
    expect(maskDocumentNumber('4821')).toBe('****');
  });
});

describe('formato por tipo (FR-003)', () => {
  const check = (country: string, documentType: string, documentNumber: string) =>
    validateDocument({ country, documentType, documentNumber });

  it.each([
    ['CO', 'CC', '10000001'],
    ['CO', 'CE', '123456'],
    ['AR', 'DNI', '12345678'],
    ['MX', 'CURP', 'XAXX010101HNEXXXA4'],
    ['BR', 'CPF', '12345678901'],
    ['VE', 'CI', '12345678'],
    ['VE', 'PASSPORT', 'AB123456'],
  ])('admite %s %s válido', (country, type, number) => {
    expect(check(country, type, number)).toBeNull();
  });

  it.each([
    ['CO', 'CC', '12345'],
    ['CO', 'CC', '12345678901'],
    ['CO', 'CC', '1234567A'],
    ['CO', 'CE', '1234'],
    ['AR', 'DNI', '123456'],
    ['MX', 'CURP', 'XAXX010101HNEXXXA'],
    ['MX', 'CURP', '123456789012345678'],
    ['BR', 'CPF', '1234567890'],
    ['VE', 'CI', 'V12345678'],
    ['VE', 'PASSPORT', 'AB12'],
  ])('rechaza %s %s %s sin repetir el número', (country, type, number) => {
    const error = check(country, type, number);

    expect(error?.field).toBe('documentNumber');
    expect(error?.message).not.toContain(number);
  });

  it('señala el tipo no admitido para el país', () => {
    expect(check('AR', 'CPF', '12345678901')?.field).toBe('documentType');
  });
});
