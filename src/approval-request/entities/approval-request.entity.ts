import { SourceType, Status } from "@prisma/client";
import { Exclude } from "class-transformer";

export class ApprovalRequestEntity {
    id!: string;
    workspaceId!: string;
    sourceType!: SourceType;
    sourceId!: string;
    title!: string;
    description!: string | null;
    reviewerUserIds!: string[];
    status!: Status;
    createdBy!: string;
    createdAt!: Date;
    updatedAt!: Date;

    @Exclude()
    idempotencyKey?: string;

    constructor(partial: any) {
        Object.assign(this, partial);
        if (partial.reviewers && Array.isArray(partial.reviewers)) {
            this.reviewerUserIds = partial.reviewers.map((r: any) => r.userId);
        } else if (Array.isArray(partial.reviewerUserIds)) {
            this.reviewerUserIds = partial.reviewerUserIds;
        } else {
            this.reviewerUserIds = [];
        }
    }
}
