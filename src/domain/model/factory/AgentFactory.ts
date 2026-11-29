/**
 * AgentFactory domain factory.
 *
 * Factory for creating Agent domain objects consistently.
 */

import { Agent } from "../entities/Agent";
import { AgentStatus } from "../entities/AgentStatus";
import { AgentId } from "../value_objects/AgentId";

export class AgentFactory {
  static create(
    agentId: string,
    name: string,
    version = "",
    description = "",
    role = "",
    ...kwargs: any
  ): Agent {
    const agentIdObj = new AgentId(agentId);
    return new Agent(
      agentIdObj.value,
      name,
      version,
      description,
      role,
      kwargs.department || "",
      kwargs.team || "",
      kwargs.trigger || [],
      kwargs.rules || [],
      kwargs.tools || [],
      kwargs.workflows || {},
      kwargs.inputSchema || {},
      kwargs.outputSchema || {},
      kwargs.config || {},
      new AgentStatus("idle"),
    );
  }

  static fromManifest(manifest: Record<string, any>): Agent {
    return new Agent(
      manifest.agent_id || manifest.id || "",
      manifest.name || manifest.agent_id || manifest.id || "",
      manifest.version || "",
      manifest.description || "",
      manifest.role || "",
      manifest.department || "",
      manifest.team || [],
      manifest.trigger || [],
      manifest.rules || [],
      manifest.tools || [],
      manifest.workflows || {},
      manifest.input_schema || {},
      manifest.output_schema || {},
      manifest.config || {},
      new AgentStatus("idle"),
    );
  }
}
