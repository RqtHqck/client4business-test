import {
    Injectable,
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { REQUIRE_ACTION_KEY } from "./require-action.decorator";

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(private reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest();
        const requiredAction = this.reflector.get<string>(
            REQUIRE_ACTION_KEY,
            context.getHandler(),
        );

        if (!requiredAction) {
            return true;
        }

        const userId = request.headers["x-user-id"];
        const workspaceId = request.headers["x-workspace-id"];
        const actionsHeader = request.headers["x-actions"];

        if (!userId) {
            throw new UnauthorizedException("Missing X-User-Id header");
        }
        if (!workspaceId) {
            throw new UnauthorizedException("Missing X-Workspace-Id header");
        }
        if (!actionsHeader) {
            throw new UnauthorizedException("Missing X-Actions header");
        }

        const actions = actionsHeader.split(",").map((a: string) => a.trim());
        if (!actions.includes(requiredAction)) {
            throw new ForbiddenException(
                `Missing required action: ${requiredAction}`,
            );
        }

        const paramsWorkspace = request.params.workspace_id;
        if (paramsWorkspace && paramsWorkspace !== workspaceId) {
            throw new ForbiddenException("Workspace mismatch");
        }

        request.user = { id: userId };
        request.workspace = { id: workspaceId };

        return true;
    }
}
