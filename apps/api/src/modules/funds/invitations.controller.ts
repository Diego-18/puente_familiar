import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentSession } from '../../common/auth/decorators';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import type { AuthenticatedSession } from '../auth/auth.service';
import { ApiProblems } from '../../common/swagger/api-problems';
import {
  CreateInvitationDto,
  InvitationListResponseDto,
  InvitationResponseDto,
  QueryInvitationsDto,
  UpdateInvitationDto,
} from './dto';
import { FundsService, type Paged } from './funds.service';
import type { FundInvitation } from './funds.types';

@ApiTags('Invitations')
@ApiBearerAuth()
@Controller()
export class InvitationsController {
  constructor(
    private readonly funds: FundsService,
    private readonly config: ConfigService,
  ) {}

  @Get('funds/:fundId/invitations')
  @ApiOperation({ summary: 'Listar las invitaciones de un fondo' })
  @ApiOkResponse({ type: InvitationListResponseDto })
  @ApiProblems(400, 401, 403, 404, 422)
  async findByFund(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Query() query: QueryInvitationsDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<InvitationListResponseDto> {
    return this.toList(await this.funds.listFundInvitations(session.user.id, fundId, query));
  }

  @Post('funds/:fundId/invitations')
  @ApiOperation({ summary: 'Invitar por documento de identidad' })
  @ApiCreatedResponse({ type: InvitationResponseDto })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async create(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Body() dto: CreateInvitationDto,
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<InvitationResponseDto> {
    const invitation = await this.funds.createInvitation(session.user.id, fundId, dto);
    const prefix = this.config.get<string>('API_PREFIX') ?? 'api/v1';
    response.setHeader('Location', `/${prefix}/invitations/${invitation.id}`);
    return InvitationResponseDto.from(invitation);
  }

  @Get('invitations')
  @ApiOperation({ summary: 'Mis invitaciones pendientes' })
  @ApiOkResponse({ type: InvitationListResponseDto })
  @ApiProblems(401, 422)
  async findMine(
    @Query() query: PaginationQueryDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<InvitationListResponseDto> {
    return this.toList(await this.funds.listMyInvitations(session.user, query));
  }

  @Patch('invitations/:invitationId')
  @ApiOperation({ summary: 'Aceptar, rechazar o cancelar una invitación' })
  @ApiOkResponse({ type: InvitationResponseDto })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async respond(
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
    @Body() dto: UpdateInvitationDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<InvitationResponseDto> {
    return InvitationResponseDto.from(
      await this.funds.respondInvitation(session.user, invitationId, dto.status),
    );
  }

  private toList({ items, meta }: Paged<FundInvitation>): InvitationListResponseDto {
    return { data: items.map((item) => InvitationResponseDto.from(item)), meta };
  }
}
