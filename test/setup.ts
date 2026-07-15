import { Status } from "@prisma/client";
import { PrismaService } from "../src/prisma/prisma.service";

export async function createRequestWithReviewers(
    prisma: PrismaService,
    data: {
        id?: string;
        workspaceId: string;
        sourceType: string;
        sourceId: string;
        title: string;
        description?: string;
        createdBy: string;
        status?: Status;
        idempotencyKey?: string;
        reviewers: string[];
    },
) {
    const request = await prisma.approvalRequest.create({
        data: {
            id: data.id,
            workspaceId: data.workspaceId,
            sourceType: data.sourceType as any,
            sourceId: data.sourceId,
            title: data.title,
            description: data.description,
            createdBy: data.createdBy,
            status: data.status || Status.pending,
            idempotencyKey: data.idempotencyKey,
        },
    });

    if (data.reviewers && data.reviewers.length > 0) {
        await prisma.approvalReviewer.createMany({
            data: data.reviewers.map((userId) => ({
                requestId: request.id,
                userId,
            })),
        });
    }

    // Возвращаем заявку вместе с ревьюерами (для согласованности с сущностью)
    return prisma.approvalRequest.findUnique({
        where: { id: request.id },
        include: { reviewers: true },
    });
}
