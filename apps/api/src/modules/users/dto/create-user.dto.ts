import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { Trim } from '../../../common/utils/trim';
import { USER_ROLES, type UserRole } from '../users.repository';

export class CreateUserDto {
  @ApiProperty({ example: 'ana@example.com', maxLength: 254 })
  @IsEmail({}, { message: 'Debe ser un correo electrónico válido' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'Ana López', minLength: 2, maxLength: 100 })
  @Trim()
  @IsString()
  @MinLength(2, { message: 'Debe tener al menos 2 caracteres' })
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ enum: USER_ROLES, default: 'member' })
  // `IsOptional` también dejaría pasar `null`, que el contrato no admite.
  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(USER_ROLES)
  role?: UserRole;
}
