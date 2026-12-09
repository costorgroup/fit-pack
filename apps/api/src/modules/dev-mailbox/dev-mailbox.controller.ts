import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators.js';
import { PrismaService } from '../../database/prisma.service.js';

export class DevMailboxMessageDto {
  @ApiProperty() id: string;
  @ApiProperty() to: string;
  @ApiProperty() subject: string;
  @ApiProperty() template: string;
  @ApiProperty() status: string;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: String, nullable: true }) text: string | null;
  @ApiProperty({ type: String, nullable: true }) html: string | null;
}

/**
 * Development mailbox. This module is only registered outside production when the
 * development email provider is active (see AppModule). It exposes message bodies, which
 * contain verification links: never enable it on a shared or public environment.
 */
@ApiTags('development')
@Controller('dev/mailbox')
export class DevMailboxController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'listDevMailbox',
    summary: 'Recent outgoing emails (development only)',
  })
  @ApiQuery({ name: 'to', required: false })
  @ApiOkResponse({ type: [DevMailboxMessageDto] })
  async list(@Query('to') to?: string): Promise<DevMailboxMessageDto[]> {
    const rows = await this.prisma.emailOutbox.findMany({
      where: to ? { toEmail: to.trim().toLowerCase() } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => ({
      id: r.id,
      to: r.toEmail,
      subject: r.subject,
      template: r.template,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      text: r.text,
      html: r.html,
    }));
  }
}
