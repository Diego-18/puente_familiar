import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentSession } from '../../common/auth/decorators';
import { ApiProblems } from '../../common/swagger/api-problems';
import type { AuthenticatedSession } from '../auth/auth.service';
import { ContributionsService } from './contributions.service';
import { BalancesResponseDto, QueryBalancesDto } from './dto';

@ApiTags('Balances')
@ApiBearerAuth()
@Controller('funds/:fundId/balances')
export class BalancesController {
  constructor(private readonly contributions: ContributionsService) {}

  @Get()
  @ApiOperation({ summary: 'Saldo contable en USD y saldo de referencia' })
  @ApiOkResponse({ type: BalancesResponseDto })
  @ApiProblems(401, 404, 422, 503)
  async find(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Query() { referenceCurrency }: QueryBalancesDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<BalancesResponseDto> {
    return BalancesResponseDto.from(
      await this.contributions.balances(session.user.id, fundId, referenceCurrency),
    );
  }
}
