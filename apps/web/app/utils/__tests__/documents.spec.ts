import { describe, expect, it } from 'vitest'
import * as api from '../../../../api/src/common/documents/document-catalog'
import { normalizeDocumentNumber as apiNormalize } from '../../../../api/src/common/documents/normalize-document'
import { COUNTRY_LABELS, DOCUMENT_CATALOG, DOCUMENT_TYPE_LABELS, normalizeDocumentNumber } from '../documents'

describe('catálogo de documentos (003, D1)', () => {
  it('es igual al de la API', () => {
    expect(DOCUMENT_CATALOG).toEqual(api.DOCUMENT_CATALOG)
  })

  it('tiene un nombre para cada país y tipo', () => {
    expect(Object.keys(COUNTRY_LABELS).sort()).toEqual([...api.COUNTRIES].sort())
    expect(Object.keys(DOCUMENT_TYPE_LABELS).sort()).toEqual([...api.DOCUMENT_TYPES].sort())
  })

  it('normaliza el número como la API (003 FR-003)', () => {
    const typed = ' 1.032-456 ab '
    expect(normalizeDocumentNumber(typed)).toBe(apiNormalize(typed))
    expect(normalizeDocumentNumber(typed)).toBe('1032456AB')
  })
})
