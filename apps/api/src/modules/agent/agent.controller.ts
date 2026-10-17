import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { AgentCreateRequest, AgentQuoteRequest } from '@trionnext/shared';
import { type Request } from 'express';
import { createZodDto } from 'nestjs-zod';

import { AuthGuard, type AuthUser, CurrentUser } from '../../common/auth';
import { IdempotencyInterceptor, idempotencyKeyOf } from '../../common/idempotency';

import { AgentService } from './agent.service';

class AgentQuoteDto extends createZodDto(AgentQuoteRequest) {}
class AgentCreateDto extends createZodDto(AgentCreateRequest) {}

@ApiTags('agent')
@Controller()
export class AgentController {
  constructor(private readonly agent: AgentService) {}

  /** Public: แสดงยอดก่อนสร้างคำขอ (docs/04 Booking Agent) */
  @Post('agent/quote')
  @HttpCode(200)
  quote(@Body() body: AgentQuoteDto) {
    return this.agent.quote(body);
  }

  /** สร้างคำขอ Curated → PENDING_PAYMENT + Order (hold 30 นาที) · ต้อง login + ยืนยันเบอร์ · Turnstile มาใน Prompt 09 */
  @Post('agent/requests')
  @UseGuards(AuthGuard)
  @UseInterceptors(IdempotencyInterceptor)
  @ApiBearerAuth()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  create(@CurrentUser() user: AuthUser, @Body() body: AgentCreateDto, @Req() req: Request) {
    return this.agent.createRequest(user.id, body, idempotencyKeyOf(req));
  }

  @Get('me/requests')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  listMine(@CurrentUser() user: AuthUser) {
    return this.agent.listMine(user.id);
  }

  @Get('me/requests/:requestNo')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  getMine(@CurrentUser() user: AuthUser, @Param('requestNo') requestNo: string) {
    return this.agent.getMine(user.id, requestNo);
  }
}
