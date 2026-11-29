/**
 * RunId value object.
 *
 * Immutable identifier for an AgentRun execution.
 */

export class RunId {
  private readonly _value: string;

  constructor(value: string) {
    if (!value || !value.trim()) {
      throw new Error("RunId must not be empty");
    }
    this._value = value.trim();
  }

  get value(): string {
    return this._value;
  }

  equals(other: RunId): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}
