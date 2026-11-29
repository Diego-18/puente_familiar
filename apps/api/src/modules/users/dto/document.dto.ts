import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import {
  COUNTRIES,
  DOCUMENT_TYPES,
  type Country,
  type DocumentType,
  type IdentityDocument,
} from '../../../common/documents/document-catalog';
import { maskDocumentNumber } from '../../../common/utils/mask-document';

/**
 * Forma del documento en el límite HTTP. El formato por país se valida en el
 * servicio, sobre el número normalizado. Ningún mensaje repite el valor (FR-009).
 */
export class DocumentDto {
  @ApiProperty({ enum: COUNTRIES })
  @IsIn(COUNTRIES, { message: 'País no admitido' })
  country!: Country;

  @ApiProperty({ enum: DOCUMENT_TYPES })
  @IsIn(DOCUMENT_TYPES, { message: 'Tipo de documento no admitido' })
  documentType!: DocumentType;

  @ApiProperty({ minLength: 4, maxLength: 32, writeOnly: true })
  @IsString({ message: 'Debe ser un texto' })
  @MinLength(4, { message: 'Debe tener al menos 4 caracteres' })
  @MaxLength(32, { message: 'Debe tener como máximo 32 caracteres' })
  documentNumber!: string;
}

export class MaskedDocumentDto {
  @ApiProperty({ enum: COUNTRIES }) country!: Country;
  @ApiProperty({ enum: DOCUMENT_TYPES }) documentType!: DocumentType;
  @ApiProperty({ example: '****4821' }) maskedNumber!: string;

  static from({ country, documentType, documentNumber }: IdentityDocument): MaskedDocumentDto {
    return Object.assign(new MaskedDocumentDto(), {
      country,
      documentType,
      maskedNumber: maskDocumentNumber(documentNumber),
    });
  }
}
