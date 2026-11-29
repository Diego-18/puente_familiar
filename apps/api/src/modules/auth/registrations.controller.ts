import { Body, Controller, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiConflictResponse, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../../common/auth/decorators';
import { UserResponseDto } from '../users/dto';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto';
import { AUTH_THROTTLE } from './password.constants';

@ApiTags('Auth')
@Controller('registrations')
export class RegistrationsController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post()
  @ApiOperation({ summary: 'Registrar una cuenta' })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiConflictResponse({ description: 'Email duplicado' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponseDto> {
    const user = await this.auth.register(dto);
    const prefix = this.config.get<string>('API_PREFIX') ?? 'api/v1';
    response.setHeader('Location', `/${prefix}/users/${user.id}`);
    return UserResponseDto.from(user);
  }
}
