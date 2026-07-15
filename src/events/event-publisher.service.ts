import { Injectable, Logger } from "@nestjs/common";
import { EventPublisher } from "./event-publisher.interface";

@Injectable()
export class EventPublisherService implements EventPublisher {
    private readonly logger = new Logger(EventPublisherService.name);

    // events service integration will here, if needed in future.
    publish(eventName: string, payload: any): void {
        this.logger.log(
            `Event published: ${eventName}, payload: ${JSON.stringify(payload)}`,
        );
    }
}
