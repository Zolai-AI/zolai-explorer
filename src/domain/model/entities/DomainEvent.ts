/**
 * DomainEvent entity.
 *
 * Represents an immutable event that occurred within the domain,
 * used for event sourcing and audit trails.
 */

export class DomainEvent {
  private readonly _eventId: string;
  private readonly _eventType: string;
  private readonly _aggregateId: string;
  private readonly _aggregateType: string;
  private readonly _payload: Record<string, any>;
  private readonly _timestamp: string;
  private readonly _version: number;

  constructor(
    eventId: string,
    eventType: string,
    aggregateId: string,
    aggregateType: string,
    payload: Record<string, any> = {},
    timestamp = "",
    version = 1,
  ) {
    this._eventId = eventId;
    this._eventType = eventType;
    this._aggregateId = aggregateId;
    this._aggregateType = aggregateType;
    this._payload = { ...payload };
    this._timestamp = timestamp;
    this._version = version;
  }

  get eventId(): string {
    return this._eventId;
  }

  get eventType(): string {
    return this._eventType;
  }

  get aggregateId(): string {
    return this._aggregateId;
  }

  get aggregateType(): string {
    return this._aggregateType;
  }

  get payload(): Record<string, any> {
    return { ...this._payload };
  }

  get timestamp(): string {
    return this._timestamp;
  }

  get version(): number {
    return this._version;
  }

  toJSON(): Record<string, any> {
    return {
      eventId: this._eventId,
      eventType: this._eventType,
      aggregateId: this._aggregateId,
      aggregateType: this._aggregateType,
      payload: { ...this._payload },
      timestamp: this._timestamp,
      version: this._version,
    };
  }

  equals(other: DomainEvent): boolean {
    return this._eventId === other._eventId;
  }
}
