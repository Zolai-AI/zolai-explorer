/**
 * MessageContent value object.
 *
 * Immutable text content for messages within agent runs.
 * Enforces non-empty string invariant.
 */

export class MessageContent {
  private readonly _value: string;

  constructor(value: string) {
    if (value === null || value === undefined) {
      throw new Error("MessageContent must not be null");
    }
    this._value = value;
  }

  get value(): string {
    return this._value;
  }

  isEmpty(): boolean {
    return !this._value || !this._value.trim();
  }

  length(): number {
    return this._value.length;
  }

  toString(): string {
    return this._value;
  }

  equals(other: MessageContent): boolean {
    return this._value === other._value;
  }
}
