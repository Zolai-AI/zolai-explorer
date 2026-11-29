/**
 * AgentStatus value object.
 *
 * Lifecycle status of an Agent.
 */

export class AgentStatus {
  private readonly _value: string;

  private static readonly VALID_STATUSES = new Set([
    "idle", "running", "completed", "failed", "paused", "stopped",
  ]);

  constructor(value: string) {
    if (!AgentStatus.VALID_STATUSES.has(value)) {
      throw new Error(`Invalid AgentStatus: ${value}. Must be one of ${Array.from(AgentStatus.VALID_STATUSES).join(", ")}`);
    }
    this._value = value;
  }

  get value(): string {
    return this._value;
  }

  equals(other: AgentStatus): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }

  static isRunnable(status: AgentStatus): boolean {
    return status.value === "idle";
  }
}
