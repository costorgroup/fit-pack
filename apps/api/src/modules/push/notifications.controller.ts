import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { PrismaService } from '../../database/prisma.service.js';

export class NotificationDto {
  @ApiProperty() id: string;
  @ApiProperty({
    enum: ['SECURITY', 'ACCOUNT', 'ORDERS', 'DELIVERY', 'REMINDERS', 'SUPPORT', 'ANNOUNCEMENT'],
  })
  category: string;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiProperty({ type: String, nullable: true, description: 'App path that opens the subject' })
  href: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Household member it is about' })
  personId: string | null;
  @ApiProperty() read: boolean;
  @ApiProperty() createdAt: string;
}

export class NotificationPageDto {
  @ApiProperty({ type: [NotificationDto] }) items: NotificationDto[];
  @ApiProperty() unread: number;
  @ApiProperty({ type: String, nullable: true, description: 'Pass as `before` for older ones' })
  next: string | null;
}

export class UnreadDto {
  @ApiProperty() unread: number;
}

export class NotificationQueryDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Id of the last item already shown' })
  before?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  @ApiPropertyOptional({ default: 20 })
  limit?: number;
}

export class MarkReadDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  @ApiPropertyOptional({ type: [String], description: 'Omit to mark everything as read' })
  ids?: string[];
}

/** The signed-in person's notification center (ADR 033), newest first. */
@ApiTags('notifications')
@Controller('me/notifications')
@AllowWithoutLegalAcceptance()
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  private unread(userId: string) {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  @Get()
  @ApiOperation({ operationId: 'listNotifications' })
  @ApiOkResponse({ type: NotificationPageDto })
  async list(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Query() q: NotificationQueryDto,
  ): Promise<NotificationPageDto> {
    const userId = p.actingUserId ?? p.userId;
    const limit = q.limit ?? 20;
    const cursor = q.before
      ? await this.prisma.notification.findFirst({ where: { id: q.before, userId } })
      : null;
    const rows = await this.prisma.notification.findMany({
      where: { userId, ...(cursor ? { createdAt: { lt: cursor.createdAt } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      items: page.map((n) => ({
        id: n.id,
        category: n.category,
        title: n.title,
        body: n.body,
        href: n.href,
        personId: n.personId,
        read: n.readAt !== null,
        createdAt: n.createdAt.toISOString(),
      })),
      unread: await this.unread(userId),
      next: rows.length > limit ? page.at(-1)!.id : null,
    };
  }

  @Get('unread')
  @ApiOperation({ operationId: 'unreadNotifications', summary: 'Count for the bell badge' })
  @ApiOkResponse({ type: UnreadDto })
  async count(@CurrentPrincipal() p: TAuthPrincipal): Promise<UnreadDto> {
    return { unread: await this.unread(p.actingUserId ?? p.userId) };
  }

  @Post('read')
  @HttpCode(200)
  @ApiOperation({ operationId: 'markNotificationsRead' })
  @ApiOkResponse({ type: UnreadDto })
  async read(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: MarkReadDto): Promise<UnreadDto> {
    const userId = p.actingUserId ?? p.userId;
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null, ...(dto.ids ? { id: { in: dto.ids } } : {}) },
      data: { readAt: new Date() },
    });
    return { unread: await this.unread(userId) };
  }
}
