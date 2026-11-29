/**
 * AgentRun entity.
 *
 * Represents a single execution of an Agent, tracking its lifecycle,
 * tool calls, evidence, and results.
 */

export class RunStatus {
  private readonly _value: string;

  private static readonly VALID_STATUSES = new Set([
    "pending", "running", "completed", "failed", "paused", "stopped",
  ]);

  constructor(value: string) {
    if (!RunStatus.VALID_STATUSES.has(value)) {
      throw new Error(`Invalid RunStatus: ${value}. Must be one of ${Array.from(RunStatus.VALID_STATUSES).join(", ")}`);
    }
    this._value = value;
  }

  get value(): string {
    return this._value;
  }

  equals(other: RunStatus): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }

  isComplete(): boolean {
    return ["completed", "failed", "stopped"].includes(this._value);
  }
}

export class AgentRun {
  private readonly _runId: string;
  private readonly _agentId: string;
  private readonly _goal: string;
  private _status: RunStatus;
  private _phases: Record<string, any>;
  private _toolCalls: any[];
  private _evidence: any[];
  private _answer: string;
  private _provider: string;
  private _model: string;
  private _turns: number;
  private _latencyMs: number;
  private _outcome: string;
  private _error: string;
  private _mode: string;
  private readonly _createdBy: string;
  private readonly _createdAt: string;
  private _finishedAt: string;

  constructor(
    runId: string,
    agentId: string,
    goal: string,
    status: RunStatus,
    phases: Record<string, any> = {},
    toolCalls: any[] = [],
    evidence: any[] = [],
    answer = "",
    provider = "",
    model = "",
    turns = 0,
    latencyMs = 0,
    outcome = "",
    error = "",
    mode = "rule",
    createdBy = "system",
    createdAt = "",
    finishedAt = "",
  ) {
    this._runId = runId;
    this._agentId = agentId;
    this._goal = goal;
    this._status = status;
    this._phases = { ...phases };
    this._toolCalls = [...toolCalls];
    this._evidence = [...evidence];
    this._answer = answer;
    this._provider = provider;
    this._model = model;
    this._turns = turns;
    this._latencyMs = latencyMs;
    this._outcome = outcome;
    this._error = error;
    this._mode = mode;
    this._createdBy = createdBy;
    this._createdAt = createdAt;
    this._finishedAt = finishedAt;
  }

  get runId(): string {
    return this._runId;
  }

  get agentId(): string {
    return this._agentId;
  }

  get goal(): string {
    return this._goal;
  }

  get status(): RunStatus {
    return this._status;
  }

  get phases(): Record<string, any> {
    return { ...this._phases };
  }

  get toolCalls(): any[] {
    return [...this._toolCalls];
  }

  get evidence(): any[] {
    return [...this._evidence];
  }

  get answer(): string {
    return this._answer;
  }

  get provider(): string {
    return this._provider;
  }

  get model(): string {
    return this._model;
  }

  get turns(): number {
    return this._turns;
  }

  get latencyMs(): number {
    return this._latencyMs;
  }

  get outcome(): string {
    return this._outcome;
  }

  get error(): string {
    return this._error;
  }

  get mode(): string {
    return this._mode;
  }

  get createdBy(): string {
    return this._createdBy;
  }

  get createdAt(): string {
    return this._createdAt;
  }

  get finishedAt(): string {
    return this._finishedAt;
  }

  withStatus(status: RunStatus): AgentRun {
    return new AgentRun(
      this._runId,
      this._agentId,
      this._goal,
      status,
      { ...this._phases },
      [...this._toolCalls],
      [...this._evidence],
      this._answer,
      this._provider,
      this._model,
      this._turns,
      this._latencyMs,
      this._outcome,
      this._error,
      this._mode,
      this._createdBy,
      this._createdAt,
      this._finishedAt,
    );
  }

  isComplete(): boolean {
    return this._status.isComplete();
  }

  toJSON(): Record<string, any> {
    return {
      runId: this._runId,
      agentId: this._agentId,
      goal: this._goal,
      status: this._status.value,
      phases: this._phases,
      toolCalls: this._toolCalls,
      evidence: this._evidence,
      answer: this._answer,
      provider: this._provider,
      model: this._model,
      turns: this._turns,
      latencyMs: this._latencyMs,
      outcome: this._outcome,
      error: this._error,
      mode: this._mode,
      createdBy: this._createdBy,
      createdAt: this._createdAt,
      finishedAt: this._finishedAt,
    };
  }

  equals(other: AgentRun): boolean {
    return this._runId === other._runId;
  }
}
