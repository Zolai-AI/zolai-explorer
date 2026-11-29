/**
 * ToolCallId value object.
 *
 * Immutable identifier for a ToolCall within an AgentRun.
 */

export class ToolCallId {
  private readonly _value: string;

  constructor(value: string) {
    if (!value || !value.trim()) {
      throw new Error("ToolCallId must not be empty");
    }
    this._value = value.trim();
  }

  get value(): string {
    return this._value;
  }

  equals(other: ToolCallId): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}
