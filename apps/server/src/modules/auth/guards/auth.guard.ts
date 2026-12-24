import { ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { UserRole } from "../../../generated/prisma/client.js";
import type { AuthenticatedRequest } from "../utils/session-account.js";
import { SessionService } from "../services/session.service.js";

const pendingPasswordKey = Symbol("pendingPasswordAllowed");
const roleKey = Symbol("roles");
const expiredSubscriptionKey = Symbol("expiredSubscriptionAllowed");
// Only for subscription status and revoking one's own session, never content access.
export const AllowExpiredSubscription = () => SetMetadata(expiredSubscriptionKey, true);
export const AllowPendingPassword = () => SetMetadata(pendingPasswordKey, true);
export const Roles = (...roles: UserRole[]) => SetMetadata(roleKey, roles);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token || token.length > 2048) throw new UnauthorizedException("UNAUTHORIZED");
    const targets = [context.getHandler(), context.getClass()];
    const allowExpired =
      this.reflector.getAllAndOverride<boolean>(expiredSubscriptionKey, targets) === true;
    const principal = await this.sessions.authenticate(token, allowExpired);
    if (
      principal.account.mustChangePassword &&
      !this.reflector.getAllAndOverride<boolean>(pendingPasswordKey, targets)
    ) {
      throw new ForbiddenException("PASSWORD_CHANGE_REQUIRED");
    }
    const roles = this.reflector.getAllAndOverride<UserRole[]>(roleKey, targets);
    if (roles && !roles.includes(principal.account.role)) throw new ForbiddenException("FORBIDDEN");
    request.principal = principal;
    return true;
  }
}
