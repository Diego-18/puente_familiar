import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentSession } from '../../common/auth/decorators';
import { ApiProblems } from '../../common/swagger/api-problems';
import type { AuthenticatedSession } from '../auth/auth.service';
import { ContributionsService } from './contributions.service';
import { CreateReversalDto, ReversalResponseDto } from './dto';

@ApiTags('Contributions')
@ApiBearerAuth()
@Controller('funds/:fundId/contributions/:contributionId/reversals')
export class ReversalsController {
  constructor(private readonly contributions: ContributionsService) {}

  @Post()
  @ApiOperation({ summary: 'Anular un aporte propio con motivo' })
  @ApiCreatedResponse({ type: ReversalResponseDto })
  @ApiProblems(401, 403, 404, 409, 422)
  async create(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Param('contributionId', ParseUUIDPipe) contributionId: string,
    @Body() dto: CreateReversalDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ReversalResponseDto> {
    return ReversalResponseDto.from(
      await this.contributions.reverse(session.user.id, fundId, contributionId, dto.reason),
    );
  }
}
