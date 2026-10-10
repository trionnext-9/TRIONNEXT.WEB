import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ErrorCode } from '@trionnext/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { ApiException } from '../../common/api-exception';
import { signAccessToken } from '../../common/auth';
import { PrismaService } from '../../infra/prisma.service';

class DevLoginDto extends createZodDto(z.object({ email: z.email() })) {}

/**
 * Dev-only login: ออก access token ให้ผู้ใช้ seed โดยไม่ต้องใส่รหัส เพื่อดูหน้า Account ระหว่างพัฒนา
 * โมดูลนี้ถูก import เฉพาะเมื่อ DEV_LOGIN_ENABLED=true และ NODE_ENV !== production (ดู app.module.ts)
 * จะถูกแทนด้วย /auth/* จริงใน prompt 02
 */
@ApiTags('dev')
@Controller('dev')
export class DevAuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('users')
  async users() {
    const users = await this.prisma.db.user.findMany({
      where: { status: 'ACTIVE', email: { endsWith: '@example.com' } },
      select: { id: true, email: true, displayName: true, kycStatus: true },
      orderBy: { createdAt: 'asc' },
    });
    return { data: users };
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() body: DevLoginDto) {
    const user = await this.prisma.db.user.findFirst({ where: { email: body.email, status: 'ACTIVE' } });
    if (!user) throw new ApiException(ErrorCode.NOT_FOUND);
    return { accessToken: await signAccessToken(user.id), user: { id: user.id, displayName: user.displayName } };
  }
}
