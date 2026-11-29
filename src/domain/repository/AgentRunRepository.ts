/**
 * AgentRunRepository interface.
 *
 * Abstract base for persisting and retrieving AgentRun domain objects.
 */

import { AgentRun } from "../model/entities/AgentRun";

export interface AgentRunRepository {
  save(run: AgentRun): void;
  findById(runId: string): AgentRun | null;
  findByAgent(agentId: string): AgentRun[];
  findByStatus(status: string): AgentRun[];
  delete(runId: string): boolean;
  count(): number;
}
