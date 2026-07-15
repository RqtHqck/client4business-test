import {
    Controller,
    Post,
    Get,
    Param,
    Body,
    UseGuards,
    Req,
    Headers,
    HttpCode,
    HttpStatus,
} from "@nestjs/common";
import { ApprovalRequestService } from "./approval-request.service";
import { CreateApprovalRequestDto } from "./dto/create-approval-request.dto";
import { ApproveRequestDto } from "./dto/approve-request.dto";
import { RejectRequestDto } from "./dto/reject-request.dto";
import { CancelRequestDto } from "./dto/cancel-request.dto";
import { ApprovalRequestEntity } from "./entities/approval-request.entity";
import { AuthGuard } from "../auth/auth.guard";
import { RequireAction } from "../auth/require-action.decorator";

@Controller("api/v1/workspaces/:workspace_id/approval-requests")
@UseGuards(AuthGuard)
export class ApprovalRequestController {
    constructor(private readonly service: ApprovalRequestService) {}

    @Post()
    @RequireAction("approval:create")
    async create(
        @Param("workspace_id") workspaceId: string,
        @Req() req: any,
        @Body() dto: CreateApprovalRequestDto,
        @Headers("idempotency-key") idempotencyKey?: string,
    ): Promise<ApprovalRequestEntity> {
        return this.service.create(
            workspaceId,
            req.user.id,
            dto,
            idempotencyKey,
        );
    }

    @Get()
    @RequireAction("approval:read")
    async findAll(
        @Param("workspace_id") workspaceId: string,
    ): Promise<ApprovalRequestEntity[]> {
        return this.service.findAll(workspaceId);
    }

    @Get(":request_id")
    @RequireAction("approval:read")
    async findOne(
        @Param("workspace_id") workspaceId: string,
        @Param("request_id") requestId: string,
    ): Promise<ApprovalRequestEntity> {
        return this.service.findOne(workspaceId, requestId);
    }

    @Post(":request_id/approve")
    @HttpCode(HttpStatus.OK)
    @RequireAction("approval:decide")
    async approve(
        @Param("workspace_id") workspaceId: string,
        @Param("request_id") requestId: string,
        @Req() req: any,
        @Body() dto: ApproveRequestDto,
    ): Promise<ApprovalRequestEntity> {
        return this.service.approve(workspaceId, requestId, req.user.id, dto);
    }

    @Post(":request_id/reject")
    @HttpCode(HttpStatus.OK)
    @RequireAction("approval:decide")
    async reject(
        @Param("workspace_id") workspaceId: string,
        @Param("request_id") requestId: string,
        @Req() req: any,
        @Body() dto: RejectRequestDto,
    ): Promise<ApprovalRequestEntity> {
        return this.service.reject(workspaceId, requestId, req.user.id, dto);
    }

    @Post(":request_id/cancel")
    @HttpCode(HttpStatus.OK)
    @RequireAction("approval:cancel")
    async cancel(
        @Param("workspace_id") workspaceId: string,
        @Param("request_id") requestId: string,
        @Req() req: any,
        @Body() dto: CancelRequestDto,
    ): Promise<ApprovalRequestEntity> {
        return this.service.cancel(workspaceId, requestId, req.user.id, dto);
    }
}
