/**
 * AgentId value object.
 *
 * Immutable identifier for an Agent. Enforces non-empty string invariant.
 */

export class AgentId {
  private readonly _value: string;

  constructor(value: string) {
    if (!value || !value.trim()) {
      throw new Error("AgentId must not be empty");
    }
    this._value = value.trim();
  }

  get value(): string {
    return this._value;
  }

  equals(other: AgentId): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}
