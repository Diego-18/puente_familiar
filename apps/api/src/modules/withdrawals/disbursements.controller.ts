import { Controller, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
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
import { WithdrawalResponseDto } from './dto';
import { WithdrawalsService } from './withdrawals.service';

@ApiTags('Disbursements')
@ApiBearerAuth()
@Controller('funds/:fundId/withdrawals/:withdrawalId/disbursements')
export class DisbursementsController {
  constructor(private readonly withdrawals: WithdrawalsService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar el desembolso simulado de una solicitud aprobada' })
  @ApiHeader({ name: IDEMPOTENCY_HEADER, required: true, schema: { format: 'uuid' } })
  @ApiCreatedResponse({ type: WithdrawalResponseDto })
  @ApiOkResponse({ type: WithdrawalResponseDto, description: 'Repetición con la misma clave' })
  @ApiProblems(401, 403, 404, 409, 422)
  async create(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Param('withdrawalId', ParseUUIDPipe) withdrawalId: string,
    @IdempotencyKey() key: string,
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<WithdrawalResponseDto> {
    const { withdrawal, replayed } = await this.withdrawals.disburse(
      session.user.id,
      fundId,
      withdrawalId,
      key,
    );
    if (replayed) response.status(200);
    return WithdrawalResponseDto.from(withdrawal);
  }
}
