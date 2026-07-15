import { Module } from "@nestjs/common";
import { ApprovalRequestController } from "./approval-request.controller";
import { ApprovalRequestService } from "./approval-request.service";
import { EventPublisherService } from "../events/event-publisher.service";
import { EVENT_PUBLISHER_TOKEN } from "../events/event-publisher.interface";

@Module({
    controllers: [ApprovalRequestController],
    providers: [
        ApprovalRequestService,
        {
            provide: EVENT_PUBLISHER_TOKEN,
            useClass: EventPublisherService,
        },
    ],
})
export class ApprovalRequestModule {}
