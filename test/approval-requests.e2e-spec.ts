import { Test, TestingModule } from "@nestjs/testing";
import {
    ClassSerializerInterceptor,
    INestApplication,
    ValidationPipe,
} from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { EventPublisher } from "../src/events/event-publisher.interface";
import { EVENT_PUBLISHER_TOKEN } from "../src/events/event-publisher.interface";
import { Reflector } from "@nestjs/core";
import { createRequestWithReviewers } from "./setup";

describe("Approval Requests (e2e)", () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let eventPublisher: EventPublisher;

    const workspaceId = "ws_test";
    const userId = "usr_test";
    const actions =
        "approval:create,approval:read,approval:decide,approval:cancel";

    const authHeaders = (extraActions?: string) => ({
        "X-User-Id": userId,
        "X-Workspace-Id": workspaceId,
        "X-Actions": extraActions || actions,
    });

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        })
            .overrideProvider(EVENT_PUBLISHER_TOKEN)
            .useValue({
                publish: jest.fn(),
            })
            .compile();

        app = moduleFixture.createNestApplication();
        app.useGlobalPipes(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
            }),
        );
        app.useGlobalInterceptors(
            new ClassSerializerInterceptor(app.get(Reflector)),
        );

        await app.init();

        prisma = app.get(PrismaService);
        eventPublisher = app.get(EVENT_PUBLISHER_TOKEN);
    });

    afterAll(async () => {
        await prisma.$disconnect();
        await app.close();
    });

    beforeEach(async () => {
        // Очищаем таблицы в правильном порядке (сначала зависимые)
        await prisma.approvalReviewer.deleteMany();
        await prisma.approvalDecision.deleteMany();
        await prisma.approvalRequest.deleteMany();
        jest.clearAllMocks();
    });

    describe("POST /api/v1/workspaces/:workspace_id/approval-requests", () => {
        const createDto = {
            sourceType: "publication",
            sourceId: "pub_123",
            title: "Test request",
            description: "Needs approval",
            reviewerUserIds: ["usr_1", "usr_2"],
        };

        it("should create a new approval request", async () => {
            const response = await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .send(createDto)
                .expect(201);

            const body = response.body;
            expect(body).toMatchObject({
                workspaceId,
                sourceType: "publication",
                sourceId: "pub_123",
                title: "Test request",
                description: "Needs approval",
                reviewerUserIds: ["usr_1", "usr_2"],
                status: "pending",
                createdBy: userId,
            });
            expect(body.id).toBeDefined();
            expect(body.createdAt).toBeDefined();
            expect(body.updatedAt).toBeDefined();
            expect(body.idempotencyKey).toBeUndefined();

            const dbRecord = await prisma.approvalRequest.findUnique({
                where: { id: body.id },
            });
            expect(dbRecord).toBeTruthy();
            expect(dbRecord?.workspaceId).toBe(workspaceId);

            // Проверяем, что ревьюеры созданы
            const reviewers = await prisma.approvalReviewer.findMany({
                where: { requestId: body.id },
            });
            expect(reviewers).toHaveLength(2);
            expect(reviewers.map((r) => r.userId)).toEqual(["usr_1", "usr_2"]);

            // Проверка события
            expect(eventPublisher.publish).toHaveBeenCalledWith(
                "approval-request.created",
                expect.objectContaining({
                    requestId: body.id,
                    workspaceId,
                    sourceType: "publication",
                    sourceId: "pub_123",
                    createdBy: userId,
                }),
            );
        });

        it("should return existing request when idempotency-key is repeated", async () => {
            const idempotencyKey = "key-123";
            const first = await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .set("Idempotency-Key", idempotencyKey)
                .send(createDto)
                .expect(201);

            const second = await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .set("Idempotency-Key", idempotencyKey)
                .send(createDto)
                .expect(201);

            expect(second.body.id).toBe(first.body.id);
            expect(second.body.createdAt).toBe(first.body.createdAt);
            expect(eventPublisher.publish).toHaveBeenCalledTimes(1);
        });

        it("should create a new request with different idempotency key", async () => {
            const first = await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .set("Idempotency-Key", "key-1")
                .send(createDto)
                .expect(201);

            const second = await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .set("Idempotency-Key", "key-2")
                .send(createDto)
                .expect(201);

            expect(second.body.id).not.toBe(first.body.id);
        });

        it("should return 403 if missing required action", async () => {
            await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders("approval:read"))
                .send(createDto)
                .expect(403);
        });

        it("should return 401 if headers missing", async () => {
            await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .send(createDto)
                .expect(401);
        });

        it("should reject if workspace in path differs from header", async () => {
            await request(app.getHttpServer())
                .post(`/api/v1/workspaces/other-ws/approval-requests`)
                .set(authHeaders())
                .send(createDto)
                .expect(403);
        });

        it("should validate DTO (invalid sourceType)", async () => {
            await request(app.getHttpServer())
                .post(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .send({ ...createDto, sourceType: "invalid" })
                .expect(400);
        });
    });

    describe("GET /api/v1/workspaces/:workspace_id/approval-requests", () => {
        it("should return only requests for the given workspace", async () => {
            await createRequestWithReviewers(prisma, {
                id: "req1",
                workspaceId,
                sourceType: "publication",
                sourceId: "pub1",
                title: "Req1",
                createdBy: userId,
                status: "pending",
                reviewers: ["a"],
            });
            await createRequestWithReviewers(prisma, {
                id: "req2",
                workspaceId,
                sourceType: "publication",
                sourceId: "pub2",
                title: "Req2",
                createdBy: userId,
                status: "approved",
                reviewers: ["b"],
            });
            await createRequestWithReviewers(prisma, {
                id: "req3",
                workspaceId: "other-ws",
                sourceType: "publication",
                sourceId: "pub3",
                title: "Other",
                createdBy: "other",
                status: "pending",
                reviewers: ["c"],
            });

            const response = await request(app.getHttpServer())
                .get(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .expect(200);

            expect(response.body).toHaveLength(2);
            expect(response.body.map((r: any) => r.id)).toEqual(
                expect.arrayContaining(["req1", "req2"]),
            );
            expect(
                response.body.every((r: any) => r.workspaceId === workspaceId),
            ).toBe(true);
            // Проверяем сортировку по убыванию createdAt (первый – самый новый)
            expect(
                new Date(response.body[0].createdAt).getTime() >
                    new Date(response.body[1].createdAt).getTime(),
            ).toBe(true);
        });

        it("should return empty array if no requests in workspace", async () => {
            const response = await request(app.getHttpServer())
                .get(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders())
                .expect(200);
            expect(response.body).toEqual([]);
        });

        it("should require approval:read action", async () => {
            await request(app.getHttpServer())
                .get(`/api/v1/workspaces/${workspaceId}/approval-requests`)
                .set(authHeaders("approval:create"))
                .expect(403);
        });
    });

    describe("GET /api/v1/workspaces/:workspace_id/approval-requests/:request_id", () => {
        let requestId: string;

        beforeEach(async () => {
            const created = await createRequestWithReviewers(prisma, {
                workspaceId,
                sourceType: "publication",
                sourceId: "pub_123",
                title: "Test",
                createdBy: userId,
                status: "pending",
                idempotencyKey: "some-key",
                reviewers: ["usr_1"],
            });
            requestId = created!.id;
        });

        it("should return the request", async () => {
            const response = await request(app.getHttpServer())
                .get(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}`,
                )
                .set(authHeaders())
                .expect(200);

            expect(response.body.id).toBe(requestId);
            expect(response.body.workspaceId).toBe(workspaceId);
            expect(response.body.idempotencyKey).toBeUndefined();
            expect(response.body.reviewerUserIds).toEqual(["usr_1"]);
        });

        it("should return 404 if request not found in workspace", async () => {
            await request(app.getHttpServer())
                .get(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/non-existent`,
                )
                .set(authHeaders())
                .expect(404);
        });

        it("should return 404 if request belongs to another workspace", async () => {
            const other = await createRequestWithReviewers(prisma, {
                workspaceId: "other-ws",
                sourceType: "publication",
                sourceId: "pub_other",
                title: "Other",
                createdBy: "other",
                status: "pending",
                reviewers: ["x"],
            });
            await request(app.getHttpServer())
                .get(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${other!.id}`,
                )
                .set(authHeaders())
                .expect(404);
        });
    });

    describe("POST /api/v1/workspaces/:workspace_id/approval-requests/:request_id/approve", () => {
        let requestId: string;

        beforeEach(async () => {
            const created = await createRequestWithReviewers(prisma, {
                workspaceId,
                sourceType: "publication",
                sourceId: "pub_123",
                title: "Test",
                createdBy: userId,
                status: "pending",
                reviewers: ["usr_1"],
            });
            requestId = created!.id;
        });

        it("should approve the request", async () => {
            const response = await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/approve`,
                )
                .set(authHeaders())
                .send({ comment: "Looks good" })
                .expect(200);

            expect(response.body.status).toBe("approved");
            expect(response.body.updatedAt).not.toBeNull();
            expect(response.body.reviewerUserIds).toEqual(["usr_1"]);

            const decisions = await prisma.approvalDecision.findMany({
                where: { requestId },
            });
            expect(decisions).toHaveLength(1);
            expect(decisions[0]).toMatchObject({
                action: "approve",
                userId,
                commentOrReason: "Looks good",
            });

            expect(eventPublisher.publish).toHaveBeenCalledWith(
                "approval-request.updated",
                expect.objectContaining({
                    requestId,
                    workspaceId,
                    status: "approved",
                    action: "approve",
                    userId,
                }),
            );
        });

        it("should reject if already final (approved)", async () => {
            await prisma.approvalRequest.update({
                where: { id: requestId },
                data: { status: "approved" },
            });
            await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/approve`,
                )
                .set(authHeaders())
                .send({ comment: "Again" })
                .expect(400)
                .expect((res) => {
                    expect(res.body.message).toContain("already approved");
                });
        });

        it("should require approval:decide action", async () => {
            await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/approve`,
                )
                .set(authHeaders("approval:read"))
                .send({ comment: "nope" })
                .expect(403);
        });
    });

    describe("POST /api/v1/workspaces/:workspace_id/approval-requests/:request_id/reject", () => {
        let requestId: string;

        beforeEach(async () => {
            const created = await createRequestWithReviewers(prisma, {
                workspaceId,
                sourceType: "publication",
                sourceId: "pub_123",
                title: "Test",
                createdBy: userId,
                status: "pending",
                reviewers: ["usr_1"],
            });
            requestId = created!.id;
        });

        it("should reject the request with reason", async () => {
            const response = await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/reject`,
                )
                .set(authHeaders())
                .send({ reason: "Brand tone is wrong" })
                .expect(200);

            expect(response.body.status).toBe("rejected");
            expect(response.body.reviewerUserIds).toEqual(["usr_1"]);

            const decisions = await prisma.approvalDecision.findMany({
                where: { requestId },
            });
            expect(decisions[0]).toMatchObject({
                action: "reject",
                userId,
                commentOrReason: "Brand tone is wrong",
            });
        });

        it("should reject if already final", async () => {
            await prisma.approvalRequest.update({
                where: { id: requestId },
                data: { status: "rejected" },
            });
            await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/reject`,
                )
                .set(authHeaders())
                .send({ reason: "again" })
                .expect(400);
        });

        it("should not allow approve after reject", async () => {
            await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/reject`,
                )
                .set(authHeaders())
                .send({ reason: "Rejected" })
                .expect(200);

            await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/approve`,
                )
                .set(authHeaders())
                .send({ comment: "Try to approve" })
                .expect(400)
                .expect((res) => {
                    expect(res.body.message).toContain("already rejected");
                });
        });
    });

    describe("POST /api/v1/workspaces/:workspace_id/approval-requests/:request_id/cancel", () => {
        let requestId: string;

        beforeEach(async () => {
            const created = await createRequestWithReviewers(prisma, {
                workspaceId,
                sourceType: "publication",
                sourceId: "pub_123",
                title: "Test",
                createdBy: userId,
                status: "pending",
                reviewers: ["usr_1"],
            });
            requestId = created!.id;
        });

        it("should cancel the request with reason", async () => {
            const response = await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/cancel`,
                )
                .set(authHeaders())
                .send({ reason: "Draft was removed" })
                .expect(200);

            expect(response.body.status).toBe("cancelled");
            expect(response.body.reviewerUserIds).toEqual(["usr_1"]);

            const decisions = await prisma.approvalDecision.findMany({
                where: { requestId },
            });
            expect(decisions[0]).toMatchObject({
                action: "cancel",
                userId,
                commentOrReason: "Draft was removed",
            });
        });

        it("should require approval:cancel action", async () => {
            await request(app.getHttpServer())
                .post(
                    `/api/v1/workspaces/${workspaceId}/approval-requests/${requestId}/cancel`,
                )
                .set(authHeaders("approval:read"))
                .send({ reason: "no" })
                .expect(403);
        });
    });

    describe("Health checks", () => {
        it("/health (GET)", async () => {
            await request(app.getHttpServer())
                .get("/health")
                .expect(200)
                .expect({ status: "ok" });
        });

        it("/ready (GET)", async () => {
            await request(app.getHttpServer())
                .get("/ready")
                .expect(200)
                .expect({ status: "ok" });
        });
    });
});
