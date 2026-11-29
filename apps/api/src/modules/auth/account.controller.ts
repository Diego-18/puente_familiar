import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentSession } from '../../common/auth/decorators';
import { ApiProblems } from '../../common/swagger/api-problems';
import { UserResponseDto } from '../users/dto';
import { AccountService } from './account.service';
import type { AuthenticatedSession } from './auth.service';
import { ChangePasswordDto, UpdateProfileDto } from './dto';
import { AUTH_THROTTLE } from './password.constants';

/** Aparte de `UsersController`: no es de administración, solo la usa la persona titular. */
@ApiTags('Users')
@ApiBearerAuth()
@Controller('users/:userId')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Patch('profile')
  @ApiOperation({ summary: 'Cambiar el nombre propio' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiProblems(400, 401, 403, 422)
  async updateProfile(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateProfileDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<UserResponseDto> {
    return UserResponseDto.from(await this.account.updateProfile(session, userId, dto));
  }

  // Probar la contraseña actual equivale a intentar un inicio de sesión (NFR-002).
  @Throttle(AUTH_THROTTLE)
  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cambiar la contraseña propia' })
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 422)
  async changePassword(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: ChangePasswordDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    await this.account.changePassword(session, userId, dto);
  }
}
