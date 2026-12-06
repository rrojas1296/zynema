import { DocumentedQuery } from "../../../common/decorators/openapi.js";
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { paginationSchema } from "../../../common/utils/pagination.js";
import { parse } from "../../../common/utils/validation.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { AccountService } from "../services/account.service.js";

@ApiTags("admin-devices")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("admin/devices")
export class AdminDevicesController {
  constructor(
    private readonly db: PrismaService,
    private readonly account: AccountService,
  ) {}

  @DocumentedQuery(paginationSchema.extend({ userId: z.uuid().optional() }))
  @Get()
  async list(@Req() { principal }: AuthenticatedRequest, @Query() raw: unknown) {
    const { page, limit, q, userId } = parse(
      paginationSchema.extend({ userId: z.uuid().optional() }),
      raw,
    );
    const where = {
      deleted: false,
      userId,
      user: {
        deleted: false,
        role: {
          in:
            principal.account.role === "ROOT"
              ? ["ADMIN" as const, "USER" as const]
              : ["USER" as const],
        },
      },
      OR: [
        { name: { contains: q, mode: "insensitive" as const } },
        { user: { email: { contains: q, mode: "insensitive" as const } } },
        { user: { name: { contains: q, mode: "insensitive" as const } } },
      ],
    };
    const [items, total] = await this.db.$transaction([
      this.db.device.findMany({
        where,
        orderBy: [{ lastSeenAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          platform: true,
          type: true,
          lastSeenAt: true,
          createdAt: true,
          revokedAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      this.db.device.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  @Delete(":id")
  @HttpCode(204)
  async revoke(@Req() { principal }: AuthenticatedRequest, @Param("id") raw: string) {
    const id = parse(z.uuid(), raw);
    const device = await this.db.device.findFirst({
      where: {
        id,
        deleted: false,
        user: {
          deleted: false,
          role: { in: principal.account.role === "ROOT" ? ["ADMIN", "USER"] : ["USER"] },
        },
      },
      select: { userId: true },
    });
    if (!device) throw new NotFoundException("NOT_FOUND");
    await this.account.revokeDevice(device.userId, id);
    await this.db.activityLog.create({
      data: { userId: principal.account.id, action: "DEVICE_REVOKED", subjectId: id },
    });
  }
}
