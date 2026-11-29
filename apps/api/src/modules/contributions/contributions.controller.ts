import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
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
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ApiProblems } from '../../common/swagger/api-problems';
import type { AuthenticatedSession } from '../auth/auth.service';
import { ContributionsService } from './contributions.service';
import { ContributionListResponseDto, ContributionResponseDto, CreateContributionDto } from './dto';
import { IDEMPOTENCY_HEADER, IdempotencyKey } from './idempotency-key.decorator';

@ApiTags('Contributions')
@ApiBearerAuth()
@Controller('funds/:fundId/contributions')
export class ContributionsController {
  constructor(
    private readonly contributions: ContributionsService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Aportes visibles del fondo' })
  @ApiOkResponse({ type: ContributionListResponseDto })
  @ApiProblems(401, 404, 422)
  async findAll(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Query() query: PaginationQueryDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ContributionListResponseDto> {
    const { items, meta } = await this.contributions.list(session.user.id, fundId, query);
    return { data: items.map((item) => ContributionResponseDto.from(item)), meta };
  }

  @Post()
  @ApiOperation({ summary: 'Registrar un aporte simulado' })
  @ApiHeader({ name: IDEMPOTENCY_HEADER, required: true, schema: { format: 'uuid' } })
  @ApiCreatedResponse({ type: ContributionResponseDto })
  @ApiOkResponse({ type: ContributionResponseDto, description: 'Repetición: el aporte original' })
  @ApiProblems(401, 403, 404, 409, 422, 503)
  async create(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @IdempotencyKey() key: string,
    @Body() dto: CreateContributionDto,
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ContributionResponseDto> {
    const { contribution, replayed } = await this.contributions.create(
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
        `/${prefix}/funds/${contribution.fundId}/contributions/${contribution.id}`,
      );
    }
    return ContributionResponseDto.from(contribution);
  }
}
