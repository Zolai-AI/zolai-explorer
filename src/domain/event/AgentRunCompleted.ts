/**
 * AgentRunCompleted domain event.
 *
 * Emitted when an AgentRun reaches a terminal state.
 */

export class AgentRunCompleted {
  readonly runId: string;
  readonly agentId: string;
  readonly status: string;
  readonly fixLoops: number;
  readonly totalLoops: number;
  readonly stages: string[];
  readonly timestamp: string;
  readonly version: number = 1;

  constructor(
    runId: string,
    agentId: string,
    status: string,
    fixLoops: number,
    totalLoops: number,
    stages: string[],
    timestamp?: string,
  ) {
    this.runId = runId;
    this.agentId = agentId;
    this.status = status;
    this.fixLoops = fixLoops;
    this.totalLoops = totalLoops;
    this.stages = [...stages];
    this.timestamp = timestamp || new Date().toISOString();
  }

  toJSON(): Record<string, any> {
    return {
      eventType: "AgentRunCompleted",
      runId: this.runId,
      agentId: this.agentId,
      status: this.status,
      fixLoops: this.fixLoops,
      totalLoops: this.totalLoops,
      stages: [...this.stages],
      timestamp: this.timestamp,
      version: this.version,
    };
  }
}
