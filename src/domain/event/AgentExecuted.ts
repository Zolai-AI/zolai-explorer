/**
 * AgentExecuted domain event.
 *
 * Emitted when an Agent completes execution successfully.
 */

export class AgentExecuted {
  readonly agentId: string;
  readonly agentName: string;
  readonly outcome: string;
  readonly turns: number;
  readonly latencyMs: number;
  readonly timestamp: string;
  readonly version: number = 1;

  constructor(agentId: string, agentName: string, outcome: string, turns: number, latencyMs: number, timestamp?: string) {
    this.agentId = agentId;
    this.agentName = agentName;
    this.outcome = outcome;
    this.turns = turns;
    this.latencyMs = latencyMs;
    this.timestamp = timestamp || new Date().toISOString();
  }

  toJSON(): Record<string, any> {
    return {
      eventType: "AgentExecuted",
      agentId: this.agentId,
      agentName: this.agentName,
      outcome: this.outcome,
      turns: this.turns,
      latencyMs: this.latencyMs,
      timestamp: this.timestamp,
      version: this.version,
    };
  }
}
