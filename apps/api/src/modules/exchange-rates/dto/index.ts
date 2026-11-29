import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, Max, Min } from 'class-validator';
import type { Conversion, RateView } from '../exchange-rates.service';
import { CURRENCIES, type Currency } from '../exchange-rates.types';

export const MAX_AMOUNT_MINOR = 999_999_999_999;

export class ConversionQueryDto {
  @ApiProperty({ enum: CURRENCIES })
  @IsIn(CURRENCIES, { message: 'Moneda no admitida' })
  from!: Currency;

  @ApiProperty({ enum: CURRENCIES })
  @IsIn(CURRENCIES, { message: 'Moneda no admitida' })
  to!: Currency;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_AMOUNT_MINOR,
    description: 'Monto en centavos',
  })
  @Type(() => Number)
  @IsInt({ message: 'Debe ser un entero en centavos' })
  @Min(1)
  @Max(MAX_AMOUNT_MINOR)
  amountMinor!: number;
}

/** Atribución que exige el proveedor en cada respuesta (FR-007). */
export class AttributionDto {
  @ApiProperty({ example: 'Rates By Exchange Rate API' })
  text!: string;

  @ApiProperty({ format: 'uri', example: 'https://www.exchangerate-api.com' })
  url!: string;
}

export const ATTRIBUTION: AttributionDto = {
  text: 'Rates By Exchange Rate API',
  url: 'https://www.exchangerate-api.com',
};

export class RateDto {
  @ApiProperty({ enum: CURRENCIES })
  quote!: Currency;

  @ApiProperty({ example: '3574.68673700', description: 'Unidades por cada USD' })
  rate!: string;

  @ApiProperty({ format: 'date-time' })
  sourceUpdatedAt!: string;

  @ApiProperty({ description: 'La captura tiene más de 48 horas' })
  stale!: boolean;

  /** Selección explícita: la fecha de captura no forma parte del contrato. */
  static from({ quote, rate, sourceUpdatedAt, stale }: RateView): RateDto {
    return Object.assign(new RateDto(), { quote, rate, sourceUpdatedAt, stale });
  }
}

export class RatesResponseDto {
  @ApiProperty({ type: [RateDto] })
  data!: RateDto[];

  @ApiProperty({ type: AttributionDto })
  attribution!: AttributionDto;

  static from(rates: RateView[]): RatesResponseDto {
    return Object.assign(new RatesResponseDto(), {
      data: rates.map((rate) => RateDto.from(rate)),
      attribution: ATTRIBUTION,
    });
  }
}

export class ConversionResponseDto {
  @ApiProperty({ enum: CURRENCIES })
  from!: Currency;

  @ApiProperty({ enum: CURRENCIES })
  to!: Currency;

  @ApiProperty({ type: 'integer' })
  amountMinor!: number;

  @ApiProperty({ type: 'integer', description: 'Redondeado al centavo (medio hacia par)' })
  convertedMinor!: number;

  @ApiProperty({ example: '11.91000000', description: 'Tasa efectiva A→B' })
  rate!: string;

  @ApiProperty({ format: 'date-time' })
  sourceUpdatedAt!: string;

  @ApiProperty()
  stale!: boolean;

  @ApiProperty({ type: AttributionDto })
  attribution!: AttributionDto;

  static from(conversion: Conversion): ConversionResponseDto {
    return Object.assign(new ConversionResponseDto(), conversion, { attribution: ATTRIBUTION });
  }
}
