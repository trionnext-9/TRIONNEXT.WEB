import { Body, Controller, Get, Param, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { OrderPaymentRequest } from '@trionnext/shared';
import { createZodDto } from 'nestjs-zod';

import { AuthGuard, type AuthUser, CurrentUser } from '../../common/auth';
import { IdempotencyInterceptor } from '../../common/idempotency';

import { CheckoutService } from './checkout.service';

class OrderPaymentDto extends createZodDto(OrderPaymentRequest) {}

@ApiTags('checkout')
@Controller('orders')
@UseGuards(AuthGuard)
@ApiBearerAuth()
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  /** ข้อมูลหน้า checkout + polling ระหว่างรอชำระ (docs/04 Cart & Checkout) */
  @Get(':id')
  view(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.checkout.view(user.id, id);
  }

  @Post(':id/payments')
  @UseInterceptors(IdempotencyInterceptor)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  pay(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: OrderPaymentDto) {
    return this.checkout.pay(user.id, id, body.method);
  }
}
