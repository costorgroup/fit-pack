import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  CurrentPrincipal,
  RequirePermissions,
  StaffOnly,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import {
  AuditPageDto,
  AuditQueryDto,
  CustomerPageDto,
  CustomerQueryDto,
  DashboardSummaryDto,
  InviteStaffDto,
  ReasonDto,
  RoleDto,
  SetStaffRolesDto,
  StaffMemberDto,
} from './dto/admin.dto.js';
import { StaffService } from './staff.service.js';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly staff: StaffService,
  ) {}

  @Get('dashboard/summary')
  @StaffOnly()
  @ApiOperation({ operationId: 'getAdminDashboardSummary' })
  @ApiOkResponse({ type: DashboardSummaryDto })
  async summary(): Promise<DashboardSummaryDto> {
    const customerWhere: Prisma.UserWhereInput = {
      customerProfile: { isNot: null },
      roles: { none: { role: { isStaff: true } } },
    };
    const [
      customers,
      verifiedCustomers,
      customersWithServiceableAddress,
      staff,
      activeCities,
      activeDeliveryZones,
    ] = await Promise.all([
      this.prisma.user.count({ where: customerWhere }),
      this.prisma.user.count({ where: { ...customerWhere, emailVerifiedAt: { not: null } } }),
      this.prisma.user.count({
        where: {
          ...customerWhere,
          addresses: { some: { deletedAt: null, deliveryZoneId: { not: null } } },
        },
      }),
      this.prisma.user.count({ where: { roles: { some: { role: { isStaff: true } } } } }),
      this.prisma.city.count({ where: { isActive: true } }),
      this.prisma.deliveryZone.count({
        where: { isActive: true, serviceArea: { status: 'ACTIVE' } },
      }),
    ]);
    return {
      customers,
      verifiedCustomers,
      customersWithServiceableAddress,
      staff,
      activeCities,
      activeDeliveryZones,
    };
  }

  @Get('roles')
  @RequirePermissions('staff.manage')
  @ApiOperation({ operationId: 'listRoles' })
  @ApiOkResponse({ type: [RoleDto] })
  roles(): Promise<RoleDto[]> {
    return this.staff.roles();
  }

  @Get('staff')
  @RequirePermissions('staff.manage')
  @ApiOperation({ operationId: 'listStaff' })
  @ApiOkResponse({ type: [StaffMemberDto] })
  listStaff(): Promise<StaffMemberDto[]> {
    return this.staff.list();
  }

  @Post('staff')
  @RequirePermissions('staff.manage')
  @ApiOperation({
    operationId: 'inviteStaff',
    summary: 'Invite a staff member (or grant roles to an existing account)',
  })
  @ApiCreatedResponse({ type: StaffMemberDto })
  invite(
    @CurrentPrincipal() actor: TAuthPrincipal,
    @Body() dto: InviteStaffDto,
    @Req() req: Request,
  ): Promise<StaffMemberDto> {
    return this.staff.invite(actor, dto, req);
  }

  @Put('staff/:id/roles')
  @RequirePermissions('staff.manage')
  @ApiOperation({ operationId: 'setStaffRoles' })
  @ApiOkResponse({ type: StaffMemberDto })
  setRoles(
    @CurrentPrincipal() actor: TAuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetStaffRolesDto,
    @Req() req: Request,
  ): Promise<StaffMemberDto> {
    return this.staff.setRoles(actor, id, dto.roleCodes, dto.reason, req);
  }

  @Post('staff/:id/disable')
  @HttpCode(200)
  @RequirePermissions('staff.manage')
  @ApiOperation({ operationId: 'disableStaff' })
  @ApiOkResponse({ type: StaffMemberDto })
  disable(
    @CurrentPrincipal() actor: TAuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReasonDto,
    @Req() req: Request,
  ): Promise<StaffMemberDto> {
    return this.staff.setStatus(actor, id, 'DISABLED', dto.reason, req);
  }

  @Post('staff/:id/enable')
  @HttpCode(200)
  @RequirePermissions('staff.manage')
  @ApiOperation({ operationId: 'enableStaff' })
  @ApiOkResponse({ type: StaffMemberDto })
  enable(
    @CurrentPrincipal() actor: TAuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReasonDto,
    @Req() req: Request,
  ): Promise<StaffMemberDto> {
    return this.staff.setStatus(actor, id, 'ACTIVE', dto.reason, req);
  }

  @Get('customers')
  @RequirePermissions('customers.read')
  @ApiOperation({ operationId: 'listCustomers' })
  @ApiOkResponse({ type: CustomerPageDto })
  async customers(@Query() q: CustomerQueryDto): Promise<CustomerPageDto> {
    const search = q.search?.trim();
    const where: Prisma.UserWhereInput = {
      customerProfile: { isNot: null },
      roles: { none: { role: { isStaff: true } } },
      ...(search
        ? {
            OR: [
              { email: { contains: search.toLowerCase() } },
              { managedBy: { email: { contains: search.toLowerCase() } } },
              { customerProfile: { displayName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        include: {
          customerProfile: { include: { city: true } },
          managedBy: { select: { email: true } },
          _count: { select: { addresses: { where: { deletedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
    ]);
    return {
      total,
      page: q.page,
      pageSize: q.pageSize,
      items: users.map((u) => ({
        id: u.id,
        // A household member has no mailbox: show the owner who manages it (ADR 019).
        email: u.managedBy?.email ?? u.email,
        householdMember: !!u.managedBy,
        displayName: u.customerProfile?.displayName ?? null,
        emailVerified: !!u.emailVerifiedAt,
        status: u.status,
        onboardingState: u.customerProfile?.onboardingState ?? 'NOT_STARTED',
        addressCount: u._count.addresses,
        cityName: u.customerProfile?.city?.name ?? null,
        createdAt: u.createdAt.toISOString(),
      })),
    };
  }

  @Get('audit')
  @RequirePermissions('audit.read')
  @ApiOperation({ operationId: 'listAuditLog' })
  @ApiOkResponse({ type: AuditPageDto })
  async auditLog(@Query() q: AuditQueryDto): Promise<AuditPageDto> {
    const where: Prisma.AuditLogWhereInput = {
      ...(q.entityType ? { entityType: q.entityType } : {}),
      ...(q.action ? { action: { startsWith: q.action } } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { email: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
    ]);
    return {
      total,
      page: q.page,
      pageSize: q.pageSize,
      items: rows.map((r) => ({
        id: r.id,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        actorEmail: r.actor?.email ?? null,
        reason: r.reason,
        before: r.before,
        after: r.after,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }
}
