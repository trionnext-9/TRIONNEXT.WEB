import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AgentQuoteRequest } from '@trionnext/shared';
import { createZodDto } from 'nestjs-zod';

import { AuthGuard, type AuthUser, CurrentUser } from '../../common/auth';

import { AgentService } from './agent.service';

class AgentQuoteDto extends createZodDto(AgentQuoteRequest) {}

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
