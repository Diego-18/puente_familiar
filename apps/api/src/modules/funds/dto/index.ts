import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmptyObject,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaginationMetaDto, PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Trim } from '../../../common/utils/trim';
import { DocumentDto, MaskedDocumentDto } from '../../users/dto';
import type { MemberView } from '../funds.service';
import {
  FUND_ROLES,
  INVITATION_RESPONSES,
  INVITATION_STATUSES,
  type Fund,
  type FundInvitation,
  type FundRole,
  type InvitationResponse,
  type InvitationStatus,
} from '../funds.types';

/** Opcional que no admite `null`: solo se omite la validación si no se envía. */
const Optional = () => ValidateIf((_object, value) => value !== undefined);

const Roles = (): PropertyDecorator => (target, key) => {
  for (const decorator of [
    IsArray({ message: 'Debe ser una lista' }),
    ArrayMinSize(1, { message: 'Indica al menos un rol' }),
    ArrayUnique({ message: 'No repitas roles' }),
    IsIn(FUND_ROLES, { each: true, message: 'Rol no admitido' }),
  ]) {
    decorator(target, key);
  }
};

export class CreateFundDto {
  @ApiProperty({ minLength: 1, maxLength: 120 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;
}

export class PermissionsPatchDto {
  @ApiPropertyOptional() @Optional() @IsBoolean() canContribute?: boolean;
  @ApiPropertyOptional() @Optional() @IsBoolean() canRequestWithdrawal?: boolean;
  @ApiPropertyOptional() @Optional() @IsBoolean() canApproveWithdrawal?: boolean;
  @ApiPropertyOptional() @Optional() @IsBoolean() canViewIndividualContributions?: boolean;
}

export class UpdateMemberDto {
  @ApiPropertyOptional({ enum: FUND_ROLES, isArray: true, minItems: 1, uniqueItems: true })
  @Optional()
  @Roles()
  roles?: FundRole[];

  @ApiPropertyOptional({ type: PermissionsPatchDto })
  @Optional()
  @IsNotEmptyObject({ nullable: false }, { message: 'Indica al menos un permiso' })
  @ValidateNested()
  @Type(() => PermissionsPatchDto)
  permissions?: PermissionsPatchDto;
}

export class CreateInvitationDto extends DocumentDto {
  @ApiProperty({ enum: FUND_ROLES, isArray: true, minItems: 1, uniqueItems: true })
  @Roles()
  roles!: FundRole[];
}

export class UpdateInvitationDto {
  @ApiProperty({ enum: INVITATION_RESPONSES })
  @IsIn(INVITATION_RESPONSES, { message: 'Estado no admitido' })
  status!: InvitationResponse;
}

export class QueryInvitationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: INVITATION_STATUSES })
  @Optional()
  @IsIn(INVITATION_STATUSES, { message: 'Estado no admitido' })
  status?: InvitationStatus;
}

export class FundResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minLength: 1, maxLength: 120 }) name!: string;
  @ApiProperty({ enum: ['USD'] }) baseCurrency!: 'USD';
  @ApiProperty({ format: 'uuid' }) createdBy!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;

  static from({ id, name, baseCurrency, createdBy, createdAt }: Fund): FundResponseDto {
    return Object.assign(new FundResponseDto(), { id, name, baseCurrency, createdBy, createdAt });
  }
}

export class PermissionsDto {
  @ApiProperty() canContribute!: boolean;
  @ApiProperty() canRequestWithdrawal!: boolean;
  @ApiProperty() canApproveWithdrawal!: boolean;
  @ApiProperty() canViewIndividualContributions!: boolean;
}

export class MemberResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) fundId!: string;
  @ApiProperty({ format: 'uuid' }) userId!: string;
  @ApiProperty({ enum: FUND_ROLES, isArray: true }) roles!: FundRole[];
  @ApiProperty({ type: PermissionsDto }) permissions!: PermissionsDto;
  @ApiProperty({ type: MaskedDocumentDto }) document!: MaskedDocumentDto;
  @ApiProperty({ format: 'date-time' }) joinedAt!: string;

  static from({ member, document }: MemberView): MemberResponseDto {
    const { id, fundId, userId, roles, permissions, joinedAt } = member;
    return Object.assign(new MemberResponseDto(), {
      id,
      fundId,
      userId,
      roles,
      permissions,
      document: MaskedDocumentDto.from(document),
      joinedAt,
    });
  }
}

export class InvitationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) fundId!: string;
  @ApiProperty({ type: MaskedDocumentDto }) document!: MaskedDocumentDto;
  @ApiProperty({ enum: FUND_ROLES, isArray: true }) roles!: FundRole[];
  @ApiProperty({ enum: INVITATION_STATUSES }) status!: InvitationStatus;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) expiresAt!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) respondedAt!: string | null;

  static from(invitation: FundInvitation): InvitationResponseDto {
    const { id, fundId, roles, status, createdAt, expiresAt, respondedAt } = invitation;
    return Object.assign(new InvitationResponseDto(), {
      id,
      fundId,
      document: MaskedDocumentDto.from(invitation.document),
      roles,
      status,
      createdAt,
      expiresAt,
      respondedAt,
    });
  }
}

export class FundListResponseDto {
  @ApiProperty({ type: [FundResponseDto] }) data!: FundResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}

export class MemberListResponseDto {
  @ApiProperty({ type: [MemberResponseDto] }) data!: MemberResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}

export class InvitationListResponseDto {
  @ApiProperty({ type: [InvitationResponseDto] }) data!: InvitationResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}
