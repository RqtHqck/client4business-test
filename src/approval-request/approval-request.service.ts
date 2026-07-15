import {
    Injectable,
    NotFoundException,
    BadRequestException,
    Logger,
    Inject,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
    EVENT_PUBLISHER_TOKEN,
    EventPublisher,
} from "../events/event-publisher.interface";
import { ApprovalRequestEntity } from "./entities/approval-request.entity";
import { Status, DecisionAction } from "@prisma/client";
import {
    CreateApprovalRequestDto,
    ApproveRequestDto,
    RejectRequestDto,
    CancelRequestDto,
} from "./dto";

@Injectable()
export class ApprovalRequestService {
    private readonly logger = new Logger(ApprovalRequestService.name);

    constructor(
        private prisma: PrismaService,
        @Inject(EVENT_PUBLISHER_TOKEN) private eventPublisher: EventPublisher,
    ) {}

    async create(
        workspaceId: string,
        userId: string,
        dto: CreateApprovalRequestDto,
        idempotencyKey?: string,
    ): Promise<ApprovalRequestEntity> {
        if (idempotencyKey) {
            const existing = await this.prisma.approvalRequest.findUnique({
                where: { idempotencyKey },
                include: { reviewers: true },
            });
            if (existing && existing.workspaceId === workspaceId) {
                this.logger.debug(
                    `Returning existing request for idempotency key ${idempotencyKey}`,
                );
                return new ApprovalRequestEntity(existing);
            }
        }

        const data: any = {
            workspaceId,
            sourceType: dto.sourceType,
            sourceId: dto.sourceId,
            title: dto.title,
            description: dto.description,
            createdBy: userId,
            status: Status.pending,
        };
        if (idempotencyKey) {
            data.idempotencyKey = idempotencyKey;
        }

        const created = await this.prisma.$transaction(async (tx) => {
            const request = await tx.approvalRequest.create({
                data,
            });

            if (dto.reviewerUserIds && dto.reviewerUserIds.length > 0) {
                await tx.approvalReviewer.createMany({
                    data: dto.reviewerUserIds.map((userId) => ({
                        requestId: request.id,
                        userId,
                    })),
                });
            }

            return tx.approvalRequest.findUnique({
                where: { id: request.id },
                include: { reviewers: true },
            });
        });

        if (!created) {
            throw new Error("Failed to create approval request");
        }

        this.eventPublisher.publish("approval-request.created", {
            requestId: created.id,
            workspaceId: created.workspaceId,
            sourceType: created.sourceType,
            sourceId: created.sourceId,
            createdBy: created.createdBy,
        });

        return new ApprovalRequestEntity(created);
    }

    async findAll(workspaceId: string): Promise<ApprovalRequestEntity[]> {
        const requests = await this.prisma.approvalRequest.findMany({
            where: { workspaceId },
            include: { reviewers: true },
            orderBy: { createdAt: "desc" },
        });
        return requests.map((r) => new ApprovalRequestEntity(r));
    }

    async findOne(
        workspaceId: string,
        requestId: string,
    ): Promise<ApprovalRequestEntity> {
        const request = await this.prisma.approvalRequest.findFirst({
            where: { id: requestId, workspaceId },
            include: { reviewers: true },
        });
        if (!request) {
            throw new NotFoundException("Approval request not found");
        }
        return new ApprovalRequestEntity(request);
    }

    private async ensurePending(
        workspaceId: string,
        requestId: string,
    ): Promise<any> {
        const request = await this.prisma.approvalRequest.findFirst({
            where: { id: requestId, workspaceId },
        });
        if (!request) {
            throw new NotFoundException("Approval request not found");
        }
        if (request.status !== Status.pending) {
            throw new BadRequestException(
                `Request is already ${request.status}`,
            );
        }
        return request;
    }

    async approve(
        workspaceId: string,
        requestId: string,
        userId: string,
        dto: ApproveRequestDto,
    ): Promise<ApprovalRequestEntity> {
        await this.ensurePending(workspaceId, requestId);

        const [updated] = await this.prisma.$transaction([
            this.prisma.approvalRequest.update({
                where: { id: requestId },
                data: { status: Status.approved },
            }),
            this.prisma.approvalDecision.create({
                data: {
                    requestId,
                    action: DecisionAction.approve,
                    userId,
                    commentOrReason: dto.comment || null,
                },
            }),
        ]);

        this.eventPublisher.publish("approval-request.updated", {
            requestId: updated.id,
            workspaceId: updated.workspaceId,
            status: updated.status,
            action: "approve",
            userId,
        });

        return this.findOne(workspaceId, requestId);
    }

    async reject(
        workspaceId: string,
        requestId: string,
        userId: string,
        dto: RejectRequestDto,
    ): Promise<ApprovalRequestEntity> {
        await this.ensurePending(workspaceId, requestId);

        const [updated] = await this.prisma.$transaction([
            this.prisma.approvalRequest.update({
                where: { id: requestId },
                data: { status: Status.rejected },
            }),
            this.prisma.approvalDecision.create({
                data: {
                    requestId,
                    action: DecisionAction.reject,
                    userId,
                    commentOrReason: dto.reason,
                },
            }),
        ]);

        this.eventPublisher.publish("approval-request.updated", {
            requestId: updated.id,
            workspaceId: updated.workspaceId,
            status: updated.status,
            action: "reject",
            userId,
            reason: dto.reason,
        });

        return this.findOne(workspaceId, requestId);
    }

    async cancel(
        workspaceId: string,
        requestId: string,
        userId: string,
        dto: CancelRequestDto,
    ): Promise<ApprovalRequestEntity> {
        await this.ensurePending(workspaceId, requestId);

        const [updated] = await this.prisma.$transaction([
            this.prisma.approvalRequest.update({
                where: { id: requestId },
                data: { status: Status.cancelled },
            }),
            this.prisma.approvalDecision.create({
                data: {
                    requestId,
                    action: DecisionAction.cancel,
                    userId,
                    commentOrReason: dto.reason,
                },
            }),
        ]);

        this.eventPublisher.publish("approval-request.updated", {
            requestId: updated.id,
            workspaceId: updated.workspaceId,
            status: updated.status,
            action: "cancel",
            userId,
            reason: dto.reason,
        });

        return this.findOne(workspaceId, requestId);
    }
}
