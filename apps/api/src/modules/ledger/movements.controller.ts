import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentSession } from '../../common/auth/decorators';
import { ApiProblems } from '../../common/swagger/api-problems';
import type { AuthenticatedSession } from '../auth/auth.service';
import { MovementListResponseDto, MovementResponseDto, QueryMovementsDto } from './dto';
import { MovementsService } from './movements.service';

@ApiTags('Movements')
@ApiBearerAuth()
@Controller('funds/:fundId/movements')
export class MovementsController {
  constructor(private readonly movements: MovementsService) {}

  @Get()
  @ApiOperation({ summary: 'Historial del fondo, filtrado por permisos' })
  @ApiOkResponse({ type: MovementListResponseDto })
  @ApiProblems(400, 401, 404, 422)
  async findAll(
    @Param('fundId', ParseUUIDPipe) fundId: string,
    @Query() query: QueryMovementsDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<MovementListResponseDto> {
    const { items, meta } = await this.movements.list(session.user.id, fundId, query);
    return { data: items.map((item) => MovementResponseDto.from(item)), meta };
  }
}
