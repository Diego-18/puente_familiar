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
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentSession } from '../../common/auth/decorators';
import { ApiProblems } from '../../common/swagger/api-problems';
import type { AuthenticatedSession } from '../auth/auth.service';
import { IDEMPOTENCY_HEADER, IdempotencyKey } from '../contributions/idempotency-key.decorator';
import {
  CreateWithdrawalDto,
  QueryWithdrawalsDto,
  UpdateWithdrawalDto,
  WithdrawalListResponseDto,
  WithdrawalResponseDto,
} from './dto';
import { WithdrawalsService } from './withdrawals.service';

@ApiTags('Withdrawals')
@ApiBearerAuth()
@Controller('funds/:fundId/withdrawals')
export class WithdrawalsController {
  constructor(
    private readonly withdrawals: WithdrawalsService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Solicitudes visibles del fondo' })
  @ApiOkResponse({ type: WithdrawalListResponseDto })
  @ApiProblems(401, 404, 422)
  async findAll(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Query() query: QueryWithdrawalsDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WithdrawalListResponseDto> {
    const { items, meta } = await this.withdrawals.list(session.user.id, fundId, query);
    return { data: items.map((item) => WithdrawalResponseDto.from(item)), meta };
  }

  @Post()
  @ApiOperation({ summary: 'Solicitar un retiro con reserva de saldo' })
  @ApiHeader({ name: IDEMPOTENCY_HEADER, required: true, schema: { format: 'uuid' } })
  @ApiCreatedResponse({ type: WithdrawalResponseDto })
  @ApiOkResponse({ type: WithdrawalResponseDto, description: 'Repetición: la solicitud original' })
  @ApiProblems(401, 403, 404, 409, 422, 503)
  async create(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @IdempotencyKey() key: string,
    @Body() dto: CreateWithdrawalDto,
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<WithdrawalResponseDto> {
    const { withdrawal, replayed } = await this.withdrawals.create(
      session.user.id,
      fundId,
      key,
      dto,
    );
    if (replayed) {
      response.status(200);
    } else {
      const prefix = this.config.get<string>('API_PREFIX') ?? 'api/v1';
      response.setHeader(
        'Location',
        `/${prefix}/funds/${withdrawal.fundId}/withdrawals/${withdrawal.id}`,
      );
    }
    return WithdrawalResponseDto.from(withdrawal);
  }

  @Get(':withdrawalId')
  @ApiOperation({ summary: 'Detalle de una solicitud' })
  @ApiOkResponse({ type: WithdrawalResponseDto })
  @ApiProblems(401, 404)
  async findOne(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Param('withdrawalId', ParseUUIDPipe) withdrawalId: string,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WithdrawalResponseDto> {
    return WithdrawalResponseDto.from(
      await this.withdrawals.get(session.user.id, fundId, withdrawalId),
    );
  }

  @Patch(':withdrawalId')
  @ApiOperation({ summary: 'Aprobar, rechazar o cancelar una solicitud pendiente' })
  @ApiOkResponse({ type: WithdrawalResponseDto })
  @ApiProblems(401, 403, 404, 409, 422, 503)
  async update(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Param('withdrawalId', ParseUUIDPipe) withdrawalId: string,
    @Body() dto: UpdateWithdrawalDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<WithdrawalResponseDto> {
    return WithdrawalResponseDto.from(
      await this.withdrawals.update(session.user.id, fundId, withdrawalId, dto),
    );
  }
}
