import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { FinancialService } from './financial.service';

@Controller('masters')
export class FinancialController {
  constructor(private readonly financialService: FinancialService) {}

  @Get('currencies')
  listCurrencies() {
    return this.financialService.listCurrencies();
  }

  @Get('exchange-rates/:baseCode')
  getRates(@Param('baseCode') baseCode: string) {
    return this.financialService.getExchangeRates(baseCode);
  }

  @Post('exchange-rates')
  updateRate(@Body() body: any) {
    return this.financialService.updateExchangeRate(body);
  }
}
