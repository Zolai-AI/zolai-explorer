/**
 * AgentRepository interface.
 *
 * Abstract base for persisting and retrieving Agent domain objects.
 */

import { Agent } from "../model/entities/Agent";

export interface AgentRepository {
  save(agent: Agent): void;
  findById(agentId: string): Agent | null;
  findAll(): Agent[];
  delete(agentId: string): boolean;
  exists(agentId: string): boolean;
  count(): number;
}
