/**
 * Agent entity.
 *
 * Represents an autonomous agent with identity, capabilities, and lifecycle state.
 */

import { AgentId } from "../value_objects/AgentId";
import { AgentStatus } from "./AgentStatus";

export class Agent {
  private readonly _agentId: AgentId;
  private _name: string;
  private _version: string;
  private _description: string;
  private _role: string;
  private _department: string;
  private _team: string;
  private _trigger: string[];
  private _rules: string[];
  private _tools: string[];
  private _workflows: Record<string, any[]>;
  private _inputSchema: Record<string, any>;
  private _outputSchema: Record<string, any>;
  private _config: Record<string, any>;
  private _status: AgentStatus;
  private _createdAt: string;

  constructor(
    agentId: string | AgentId,
    name: string,
    version = "",
    description = "",
    role = "",
    department = "",
    team = "",
    trigger: string[] = [],
    rules: string[] = [],
    tools: string[] = [],
    workflows: Record<string, any[]> = {},
    inputSchema: Record<string, any> = {},
    outputSchema: Record<string, any> = {},
    config: Record<string, any> = {},
    status: AgentStatus = new AgentStatus("idle"),
    createdAt = "",
  ) {
    this._agentId = agentId instanceof AgentId ? agentId : new AgentId(agentId);
    this._name = name;
    this._version = version;
    this._description = description;
    this._role = role;
    this._department = department;
    this._team = team;
    this._trigger = [...trigger];
    this._rules = [...rules];
    this._tools = [...tools];
    this._workflows = { ...workflows };
    this._inputSchema = { ...inputSchema };
    this._outputSchema = { ...outputSchema };
    this._config = { ...config };
    this._status = status;
    this._createdAt = createdAt;
  }

  get agentId(): AgentId {
    return this._agentId;
  }

  get name(): string {
    return this._name;
  }

  get version(): string {
    return this._version;
  }

  get description(): string {
    return this._description;
  }

  get role(): string {
    return this._role;
  }

  get department(): string {
    return this._department;
  }

  get team(): string {
    return this._team;
  }

  get trigger(): string[] {
    return [...this._trigger];
  }

  get rules(): string[] {
    return [...this._rules];
  }

  get tools(): string[] {
    return [...this._tools];
  }

  get workflows(): Record<string, any[]> {
    return { ...this._workflows };
  }

  get inputSchema(): Record<string, any> {
    return { ...this._inputSchema };
  }

  get outputSchema(): Record<string, any> {
    return { ...this._outputSchema };
  }

  get config(): Record<string, any> {
    return { ...this._config };
  }

  get status(): AgentStatus {
    return this._status;
  }

  get createdAt(): string {
    return this._createdAt;
  }

  withStatus(status: AgentStatus): Agent {
    return new Agent(
      this._agentId,
      this._name,
      this._version,
      this._description,
      this._role,
      this._department,
      this._team,
      [...this._trigger],
      [...this._rules],
      [...this._tools],
      { ...this._workflows },
      { ...this._inputSchema },
      { ...this._outputSchema },
      { ...this._config },
      status,
      this._createdAt,
    );
  }

  isRunnable(): boolean {
    return AgentStatus.isRunnable(this._status);
  }

  toJSON(): Record<string, any> {
    return {
      agentId: this._agentId.value,
      name: this._name,
      version: this._version,
      description: this._description,
      role: this._role,
      department: this._department,
      team: this._team,
      trigger: this._trigger,
      rules: this._rules,
      tools: this._tools,
      workflows: this._workflows,
      inputSchema: this._inputSchema,
      outputSchema: this._outputSchema,
      config: this._config,
      status: this._status.value,
      createdAt: this._createdAt,
    };
  }

  equals(other: Agent): boolean {
    return this._agentId.equals(other._agentId);
  }
}
