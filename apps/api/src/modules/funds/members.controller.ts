import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentSession } from '../../common/auth/decorators';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import type { AuthenticatedSession } from '../auth/auth.service';
import { ApiProblems } from '../../common/swagger/api-problems';
import { MemberListResponseDto, MemberResponseDto, UpdateMemberDto } from './dto';
import { FundsService } from './funds.service';

@ApiTags('Members')
@ApiBearerAuth()
@Controller('funds/:fundId/members')
export class MembersController {
  constructor(private readonly funds: FundsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar integrantes del fondo' })
  @ApiOkResponse({ type: MemberListResponseDto })
  @ApiProblems(400, 401, 404, 422)
  async findAll(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Query() query: PaginationQueryDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<MemberListResponseDto> {
    const { items, meta } = await this.funds.listMembers(session.user.id, fundId, query);
    return { data: items.map((view) => MemberResponseDto.from(view)), meta };
  }

  @Patch(':memberId')
  @ApiOperation({ summary: 'Cambiar roles y permisos de un integrante' })
  @ApiOkResponse({ type: MemberResponseDto })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async update(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateMemberDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<MemberResponseDto> {
    return MemberResponseDto.from(
      await this.funds.updateMember(session.user.id, fundId, memberId, dto),
    );
  }

  @Delete(':memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retirar a un integrante' })
  @ApiNoContentResponse({ description: 'Integrante retirado' })
  @ApiProblems(400, 401, 403, 404, 409)
  async remove(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<void> {
    await this.funds.removeMember(session.user.id, fundId, memberId);
  }
}
