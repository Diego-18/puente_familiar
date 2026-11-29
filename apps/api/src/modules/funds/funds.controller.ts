import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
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
import { CreateFundDto, FundListResponseDto, FundResponseDto } from './dto';
import { FundsService } from './funds.service';

@ApiTags('Funds')
@ApiBearerAuth()
@Controller('funds')
export class FundsController {
  constructor(
    private readonly funds: FundsService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar los fondos propios' })
  @ApiOkResponse({ type: FundListResponseDto })
  @ApiProblems(401, 422)
  async findAll(
    @Query() query: PaginationQueryDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<FundListResponseDto> {
    const { items, meta } = await this.funds.listFunds(session.user.id, query);
    return { data: items.map((fund) => FundResponseDto.from(fund)), meta };
  }

  @Post()
  @ApiOperation({ summary: 'Crear un fondo' })
  @ApiCreatedResponse({ type: FundResponseDto })
  @ApiProblems(401, 422)
  async create(
    @Body() dto: CreateFundDto,
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<FundResponseDto> {
    const fund = await this.funds.createFund(session.user, dto.name);
    const prefix = this.config.get<string>('API_PREFIX') ?? 'api/v1';
    response.setHeader('Location', `/${prefix}/funds/${fund.id}`);
    return FundResponseDto.from(fund);
  }

  @Get(':fundId')
  @ApiOperation({ summary: 'Detalle de un fondo' })
  @ApiOkResponse({ type: FundResponseDto })
  @ApiProblems(400, 401, 404)
  async findOne(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<FundResponseDto> {
    return FundResponseDto.from(await this.funds.getFund(session.user.id, fundId));
  }
}
