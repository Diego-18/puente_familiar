import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsRFC3339 } from 'class-validator';
import { PaginationMetaDto, PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Optional } from '../../../common/utils/optional';
import { MOVEMENT_TYPES, type Movement, type MovementType } from '../movements.types';

const DATE_TIME = 'Debe ser una fecha y hora ISO 8601 con zona horaria';

export class QueryMovementsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: MOVEMENT_TYPES })
  @Optional()
  @IsIn(MOVEMENT_TYPES, { message: 'Tipo de movimiento no admitido' })
  type?: MovementType;

  @ApiPropertyOptional({ format: 'date-time' })
  @Optional()
  @IsRFC3339({ message: DATE_TIME })
  from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @Optional()
  @IsRFC3339({ message: DATE_TIME })
  to?: string;
}

export class MovementSummaryDto {
  @ApiProperty({ type: 'integer', nullable: true }) usdAmountMinor!: number | null;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
  @ApiProperty({ type: Boolean, nullable: true }) simulated!: boolean | null;
}

export class MovementResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: MOVEMENT_TYPES }) type!: MovementType;
  @ApiProperty({ format: 'uuid' }) actorId!: string;
  @ApiProperty({ format: 'date-time' }) occurredAt!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) referenceId!: string | null;
  @ApiProperty({ type: MovementSummaryDto }) summary!: MovementSummaryDto;

  static from(movement: Movement): MovementResponseDto {
    return Object.assign(new MovementResponseDto(), movement);
  }
}

export class MovementListResponseDto {
  @ApiProperty({ type: [MovementResponseDto] }) data!: MovementResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}
