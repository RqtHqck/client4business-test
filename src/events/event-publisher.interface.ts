export interface EventPublisher {
    publish(eventName: string, payload: any): void;
}

export const EVENT_PUBLISHER_TOKEN = "EVENT_PUBLISHER";
