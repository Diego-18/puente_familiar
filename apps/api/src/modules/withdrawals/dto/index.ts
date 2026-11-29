import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { PaginationMetaDto, PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Optional } from '../../../common/utils/optional';
import { Trim } from '../../../common/utils/trim';
import { ATTRIBUTION, AttributionDto, MAX_AMOUNT_MINOR } from '../../exchange-rates/dto';
import { CURRENCIES, type Currency } from '../../exchange-rates/exchange-rates.types';
import type { WithdrawalView } from '../withdrawals.service';
import {
  REJECTION_REASON_MAX,
  REJECTION_REASON_MIN,
  WITHDRAWAL_DECISIONS,
  WITHDRAWAL_STATUSES,
  type WithdrawalDecision,
  type WithdrawalStatus,
} from '../withdrawals.types';

export class CreateWithdrawalDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_AMOUNT_MINOR,
    description: 'Monto a reservar, en centavos de USD',
  })
  @IsInt({ message: 'Debe ser un entero en centavos' })
  @Min(1)
  @Max(MAX_AMOUNT_MINOR)
  usdAmountMinor!: number;

  @ApiProperty({ enum: CURRENCIES })
  @IsIn(CURRENCIES, { message: 'Moneda no admitida' })
  deliveryCurrency!: Currency;
}

export class UpdateWithdrawalDto {
  @ApiProperty({ enum: WITHDRAWAL_DECISIONS })
  @IsIn(WITHDRAWAL_DECISIONS, { message: 'Estado no admitido' })
  status!: WithdrawalDecision;

  @ApiPropertyOptional({
    minLength: REJECTION_REASON_MIN,
    maxLength: REJECTION_REASON_MAX,
    description: 'Obligatorio al rechazar',
  })
  @ValidateIf(
    ({ status, reason }: UpdateWithdrawalDto) => status === 'rejected' || reason !== undefined,
  )
  @Trim()
  @IsString({ message: 'Obligatorio al rechazar' })
  @MinLength(REJECTION_REASON_MIN)
  @MaxLength(REJECTION_REASON_MAX)
  reason?: string;
}

export class QueryWithdrawalsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: WITHDRAWAL_STATUSES })
  @Optional()
  @IsIn(WITHDRAWAL_STATUSES, { message: 'Estado no admitido' })
  status?: WithdrawalStatus;
}

export class WithdrawalEstimateDto {
  @ApiProperty({ type: 'integer' }) deliveryAmountMinor!: number;
  @ApiProperty({ example: '3574.68673700' }) rate!: string;
  @ApiProperty({ format: 'date-time' }) sourceUpdatedAt!: string;
  @ApiProperty({ description: 'La captura tiene más de 48 horas' }) stale!: boolean;
  @ApiProperty({ enum: [true], description: 'La tasa final se fija al aprobar' })
  estimated!: true;
  @ApiProperty({ type: AttributionDto }) attribution!: AttributionDto;
}

export class WithdrawalResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) fundId!: string;
  @ApiProperty({ format: 'uuid' }) beneficiaryId!: string;
  @ApiProperty({ type: 'integer' }) usdAmountMinor!: number;
  @ApiProperty({ enum: CURRENCIES }) deliveryCurrency!: Currency;
  @ApiProperty({ type: WithdrawalEstimateDto, nullable: true })
  estimate!: WithdrawalEstimateDto | null;
  @ApiProperty({ type: 'integer', nullable: true }) deliveryAmountMinor!: number | null;
  @ApiProperty({ type: String, nullable: true }) rateApplied!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) rateAsOf!: string | null;
  @ApiProperty({ enum: WITHDRAWAL_STATUSES }) status!: WithdrawalStatus;
  @ApiProperty({ type: String, nullable: true }) rejectionReason!: string | null;
  @ApiProperty({ description: 'Desembolsada sin mover dinero real' }) simulated!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) disbursedAt!: string | null;

  static from({ estimate, ...withdrawal }: WithdrawalView): WithdrawalResponseDto {
    return Object.assign(new WithdrawalResponseDto(), withdrawal, {
      estimate: estimate && { ...estimate, attribution: ATTRIBUTION },
    });
  }
}

export class WithdrawalListResponseDto {
  @ApiProperty({ type: [WithdrawalResponseDto] }) data!: WithdrawalResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}
