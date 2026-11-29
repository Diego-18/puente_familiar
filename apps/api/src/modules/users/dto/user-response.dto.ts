import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../common/dto/pagination.dto';
import { USER_ROLES, type User, type UserRole } from '../users.repository';
import { MaskedDocumentDto } from './document.dto';

export class UserResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'email', maxLength: 254 }) email!: string;
  @ApiProperty({ minLength: 2, maxLength: 100 }) name!: string;
  @ApiProperty({ enum: USER_ROLES }) role!: UserRole;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;

  @ApiProperty({ type: MaskedDocumentDto, nullable: true })
  document!: MaskedDocumentDto | null;

  /** El número entero nunca sale en una respuesta (009, FR-008). */
  static from({ document, ...user }: User): UserResponseDto {
    return Object.assign(new UserResponseDto(), user, {
      document: document && MaskedDocumentDto.from(document),
    });
  }
}

export class UserListResponseDto {
  @ApiProperty({ type: [UserResponseDto] }) data!: UserResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}
