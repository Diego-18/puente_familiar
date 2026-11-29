import { Body, Controller, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentSession } from '../../common/auth/decorators';
import type { AuthenticatedSession } from '../auth/auth.service';
import { AUTH_THROTTLE } from '../auth/password.constants';
import { DocumentDto, UserResponseDto } from './dto';
import { UserDocumentService } from './user-document.service';

/** Aparte de `UsersController`: no es de administración, solo la usa la persona titular. */
@ApiTags('Users')
@ApiBearerAuth()
@Controller('users/:userId/document')
export class UserDocumentController {
  constructor(private readonly documents: UserDocumentService) {}

  // También permite probar documentos ajenos, así que lleva el límite del registro.
  @Throttle(AUTH_THROTTLE)
  @Put()
  @ApiOperation({ summary: 'Registrar o corregir el documento propio' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiForbiddenResponse({ description: 'El userId no corresponde a la sesión' })
  @ApiConflictResponse({ description: 'Documento en uso' })
  @ApiUnprocessableEntityResponse({ description: 'Documento inválido o no admitido' })
  async set(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: DocumentDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<UserResponseDto> {
    return UserResponseDto.from(await this.documents.setOwnDocument(session.user.id, userId, dto));
  }
}
