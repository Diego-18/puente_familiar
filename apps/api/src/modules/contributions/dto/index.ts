import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationMetaDto } from '../../../common/dto/pagination.dto';
import { Optional } from '../../../common/utils/optional';
import { Trim } from '../../../common/utils/trim';
import { ATTRIBUTION, AttributionDto, MAX_AMOUNT_MINOR } from '../../exchange-rates/dto';
import { CURRENCIES, type Currency } from '../../exchange-rates/exchange-rates.types';
import type { Balances, Contribution, Reversal } from '../contributions.service';

const NOTE_MAX = 280;

export class CreateContributionDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_AMOUNT_MINOR,
    description: 'Centavos de la moneda indicada',
  })
  @IsInt({ message: 'Debe ser un entero en centavos' })
  @Min(1)
  @Max(MAX_AMOUNT_MINOR)
  amountMinor!: number;

  @ApiProperty({ enum: CURRENCIES })
  @IsIn(CURRENCIES, { message: 'Moneda no admitida' })
  currency!: Currency;

  @ApiPropertyOptional({ maxLength: NOTE_MAX })
  @Optional()
  @Trim()
  @IsString()
  @MaxLength(NOTE_MAX)
  note?: string;
}

export class CreateReversalDto {
  @ApiProperty({ minLength: 3, maxLength: NOTE_MAX })
  @Trim()
  @IsString()
  @MinLength(3)
  @MaxLength(NOTE_MAX)
  reason!: string;
}

export class QueryBalancesDto {
  @ApiPropertyOptional({ enum: CURRENCIES })
  @Optional()
  @IsIn(CURRENCIES, { message: 'Moneda no admitida' })
  referenceCurrency?: Currency;
}

export class ContributionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) fundId!: string;
  @ApiProperty({ format: 'uuid' }) contributorId!: string;
  @ApiProperty({ type: 'integer' }) amountMinor!: number;
  @ApiProperty({ enum: CURRENCIES }) currency!: Currency;
  @ApiProperty({ type: 'integer' }) usdAmountMinor!: number;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Unidades de la moneda por USD; nula si la moneda es USD',
  })
  rateApplied!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) rateAsOf!: string | null;
  @ApiProperty({ enum: ['valid', 'reversed'] }) status!: Contribution['status'];
  @ApiProperty({ enum: ['SIMULATED'] }) source!: Contribution['source'];
  @ApiProperty({ type: String, nullable: true }) note!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;

  static from(contribution: Contribution): ContributionResponseDto {
    return Object.assign(new ContributionResponseDto(), contribution);
  }
}

export class ContributionListResponseDto {
  @ApiProperty({ type: [ContributionResponseDto] }) data!: ContributionResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}

export class ReversalResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) contributionId!: string;
  @ApiProperty({ type: 'integer' }) usdAmountMinor!: number;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;

  static from(reversal: Reversal): ReversalResponseDto {
    return Object.assign(new ReversalResponseDto(), reversal);
  }
}

export class ReferenceBalanceDto {
  @ApiProperty({ enum: CURRENCIES }) currency!: Currency;
  @ApiProperty({ type: 'integer' }) amountMinor!: number;
  @ApiProperty({ example: '3574.68673700' }) rate!: string;
  @ApiProperty({ format: 'date-time' }) sourceUpdatedAt!: string;
  @ApiProperty({ description: 'La captura tiene más de 48 horas' }) stale!: boolean;
  @ApiProperty({ enum: [true], description: 'Nunca es dinero disponible' }) estimated!: true;
  @ApiProperty({ type: AttributionDto }) attribution!: AttributionDto;
}

export class BalancesResponseDto {
  @ApiProperty({ type: 'integer', description: 'Saldo contable real en centavos de USD' })
  accountingUsdMinor!: number;

  @ApiProperty({ type: ReferenceBalanceDto, nullable: true })
  reference!: ReferenceBalanceDto | null;

  static from({ accountingUsdMinor, reference }: Balances): BalancesResponseDto {
    return Object.assign(new BalancesResponseDto(), {
      accountingUsdMinor,
      reference: reference && { ...reference, attribution: ATTRIBUTION },
    });
  }
}
