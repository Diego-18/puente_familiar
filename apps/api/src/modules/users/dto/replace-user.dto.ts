import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../../common/utils/trim';
import { USER_ROLES, type UserRole } from '../users.repository';

/** Representación completa: PUT falla si falta cualquier campo obligatorio. */
export class ReplaceUserDto {
  @ApiProperty({ example: 'ana@example.com', maxLength: 254 })
  @IsEmail({}, { message: 'Debe ser un correo electrónico válido' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'Ana López', minLength: 2, maxLength: 100 })
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ enum: USER_ROLES })
  @IsIn(USER_ROLES)
  role!: UserRole;
}
