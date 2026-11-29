/**
 * AgentSpec domain specification.
 *
 * Encapsulates specification objects for validating and querying Agent entities.
 * Implements the Specification pattern for composable business rules.
 */

import { Agent } from "../entities/Agent";
import { AgentStatus } from "../entities/AgentStatus";

export class AgentSpec {
  static isRunnable(agent: Agent): boolean {
    return agent.status.value === "idle";
  }

  static hasTools(agent: Agent): boolean {
    return agent.tools.length > 0;
  }

  static hasName(agent: Agent, name: string): boolean {
    return agent.name.toLowerCase() === name.toLowerCase();
  }

  static satisfiesAll(agent: Agent, specs: Array<AgentSpec>): boolean {
    return specs.every((spec) => spec(agent));
  }

  constructor(public readonly test: (agent: Agent) => boolean = () => true) {}

  __call(agent: Agent): boolean {
    return this.test(agent);
  }
}

export class AgentStatusSpec extends AgentSpec {
  constructor(private readonly status: AgentStatus) {
    super((agent: Agent) => agent.status.equals(status));
  }
}
