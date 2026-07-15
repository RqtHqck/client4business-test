import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { ApprovalRequestModule } from "./approval-request/approval-request.module";
import { HealthController } from "./health/health.controller";

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PrismaModule,
        ApprovalRequestModule,
    ],
    controllers: [HealthController],
})
export class AppModule {}
