/**
 * ToolCall entity.
 *
 * Represents a single tool invocation within an AgentRun, tracking
 * the tool name, input, output, and execution status.
 */

export class ToolCallStatus {
  private readonly _value: string;

  private static readonly VALID_STATUSES = new Set([
    "pending", "running", "completed", "failed", "timeout",
  ]);

  constructor(value: string) {
    if (!ToolCallStatus.VALID_STATUSES.has(value)) {
      throw new Error(`Invalid ToolCallStatus: ${value}. Must be one of ${Array.from(ToolCallStatus.VALID_STATUSES).join(", ")}`);
    }
    this._value = value;
  }

  get value(): string {
    return this._value;
  }

  equals(other: ToolCallStatus): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }

  isComplete(): boolean {
    return ["completed", "failed", "timeout"].includes(this._value);
  }
}

export class ToolCall {
  private readonly _toolCallId: string;
  private readonly _toolName: string;
  private _input: Record<string, any>;
  private _output: Record<string, any> | null;
  private _status: ToolCallStatus;
  private _error: string;
  private _turn: number;
  private _latencyMs: number;

  constructor(
    toolCallId: string,
    toolName: string,
    input: Record<string, any> = {},
    output: Record<string, any> | null = null,
    status: ToolCallStatus = new ToolCallStatus("pending"),
    error = "",
    turn = 1,
    latencyMs = 0,
  ) {
    this._toolCallId = toolCallId;
    this._toolName = toolName;
    this._input = { ...input };
    this._output = output ? { ...output } : null;
    this._status = status;
    this._error = error;
    this._turn = turn;
    this._latencyMs = latencyMs;
  }

  get toolCallId(): string {
    return this._toolCallId;
  }

  get toolName(): string {
    return this._toolName;
  }

  get input(): Record<string, any> {
    return { ...this._input };
  }

  get output(): Record<string, any> | null {
    return this._output ? { ...this._output } : null;
  }

  get status(): ToolCallStatus {
    return this._status;
  }

  get error(): string {
    return this._error;
  }

  get turn(): number {
    return this._turn;
  }

  get latencyMs(): number {
    return this._latencyMs;
  }

  withOutput(output: Record<string, any>, status: ToolCallStatus = new ToolCallStatus("completed")): ToolCall {
    return new ToolCall(
      this._toolCallId,
      this._toolName,
      { ...this._input },
      { ...output },
      status,
      this._error,
      this._turn,
      this._latencyMs,
    );
  }

  withError(error: string, status: ToolCallStatus = new ToolCallStatus("failed")): ToolCall {
    return new ToolCall(
      this._toolCallId,
      this._toolName,
      { ...this._input },
      this._output ? { ...this._output } : null,
      status,
      error,
      this._turn,
      this._latencyMs,
    );
  }

  isComplete(): boolean {
    return this._status.isComplete();
  }

  equals(other: ToolCall): boolean {
    return this._toolCallId === other._toolCallId;
  }
}
