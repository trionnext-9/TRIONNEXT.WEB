import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ErrorCode } from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import { AuthGuard, type AuthUser, CurrentUser } from '../../common/auth';
import { PrismaService } from '../../infra/prisma.service';

@ApiTags('account')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('me')
export class AccountController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async me(@CurrentUser() user: AuthUser) {
    const u = await this.prisma.db.user.findUnique({ where: { id: user.id } });
    if (!u || u.status !== 'ACTIVE') throw new ApiException(ErrorCode.UNAUTHENTICATED);
    return {
      id: u.id,
      displayName: u.displayName,
      email: u.email,
      phoneVerified: u.phoneVerifiedAt != null,
      kycStatus: u.kycStatus,
      locale: u.locale,
    };
  }

  /** บัตรที่ได้ผ่าน Trion Next (บันทึกผลการกด ไม่ใช่บัตรที่เราออกเอง) */
  @Get('tickets')
  async tickets(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.db.ticket.findMany({
      where: { ownerId: user.id },
      include: {
        showtime: true,
        request: {
          select: {
            requestNo: true,
            listing: { select: { slug: true, title: true, venueName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      data: rows.map((t) => ({
        id: t.id,
        status: t.status,
        zoneLabel: t.zoneLabel,
        seatLabel: t.seatLabel,
        faceValueSatang: t.faceValueSatang,
        deliveryMethod: t.deliveryMethod,
        deliveryRef: t.deliveryRef,
        hasFile: t.fileKey != null,
        deliveredAt: t.deliveredAt?.toISOString() ?? null,
        showtime: t.showtime
          ? { label: t.showtime.label, startsAt: t.showtime.startsAt.toISOString() }
          : null,
        requestNo: t.request.requestNo,
        event: t.request.listing,
      })),
      nextCursor: null,
    };
  }
}
