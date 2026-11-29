import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiProblems } from '../../common/swagger/api-problems';
import { ConversionQueryDto, ConversionResponseDto, RatesResponseDto } from './dto';
import { ExchangeRatesService } from './exchange-rates.service';

@ApiTags('ExchangeRates')
@ApiBearerAuth()
@Controller()
export class ExchangeRatesController {
  constructor(private readonly exchangeRates: ExchangeRatesService) {}

  @Get('exchange-rates')
  @ApiOperation({ summary: 'Tasas vigentes de USD frente a las monedas admitidas' })
  @ApiOkResponse({ type: RatesResponseDto })
  @ApiProblems(401, 503)
  async findAll(): Promise<RatesResponseDto> {
    return RatesResponseDto.from(await this.exchangeRates.listRates());
  }

  @Get('conversions')
  @ApiOperation({ summary: 'Convertir un monto entre dos monedas admitidas' })
  @ApiOkResponse({ type: ConversionResponseDto })
  @ApiProblems(401, 422, 503)
  async convert(@Query() query: ConversionQueryDto): Promise<ConversionResponseDto> {
    return ConversionResponseDto.from(await this.exchangeRates.convert(query));
  }
}
