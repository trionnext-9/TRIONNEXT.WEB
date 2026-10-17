import { Module } from '@nestjs/common';

import { LedgerModule } from '../ledger/ledger.module';

import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';
import { paymentProviderFactory } from './payment-provider';

@Module({
  imports: [LedgerModule],
  controllers: [CheckoutController],
  providers: [CheckoutService, paymentProviderFactory],
})
export class CheckoutModule {}
