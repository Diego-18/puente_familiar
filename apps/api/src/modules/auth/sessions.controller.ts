import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentSession, Public } from '../../common/auth/decorators';
import { UserResponseDto } from '../users/dto';
import { AuthService, type AuthenticatedSession } from './auth.service';
import { LoginDto, NewSessionResponseDto, SessionResponseDto } from './dto';
import { AUTH_THROTTLE } from './password.constants';

@ApiTags('Auth')
@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post()
  @ApiOperation({ summary: 'Iniciar sesión' })
  @ApiCreatedResponse({ type: NewSessionResponseDto })
  @ApiUnauthorizedResponse({ description: 'Credenciales no válidas' })
  async create(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<NewSessionResponseDto> {
    const { accessToken, expiresAt, user } = await this.auth.login(dto);
    const prefix = this.config.get<string>('API_PREFIX') ?? 'api/v1';
    response.setHeader('Location', `/${prefix}/sessions/current`);
    response.setHeader('Cache-Control', 'no-store');
    return { accessToken, tokenType: 'Bearer', expiresAt, user: UserResponseDto.from(user) };
  }

  @Get('current')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Consultar la sesión actual' })
  @ApiOkResponse({ type: SessionResponseDto })
  current(@CurrentSession() session: AuthenticatedSession): SessionResponseDto {
    return { expiresAt: session.expiresAt, user: UserResponseDto.from(session.user) };
  }

  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cerrar sesión' })
  @ApiNoContentResponse()
  async remove(@CurrentSession() session: AuthenticatedSession): Promise<void> {
    await this.auth.logout(session.tokenHash);
  }
}
