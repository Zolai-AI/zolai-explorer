/**
 * ToolCallExecuted domain event.
 *
 * Emitted when a ToolCall completes execution.
 */

export class ToolCallExecuted {
  readonly toolCallId: string;
  readonly toolName: string;
  readonly status: string;
  readonly turn: number;
  readonly timestamp: string;
  readonly version: number = 1;

  constructor(toolCallId: string, toolName: string, status: string, turn: number, timestamp?: string) {
    this.toolCallId = toolCallId;
    this.toolName = toolName;
    this.status = status;
    this.turn = turn;
    this.timestamp = timestamp || new Date().toISOString();
  }

  toJSON(): Record<string, any> {
    return {
      eventType: "ToolCallExecuted",
      toolCallId: this.toolCallId,
      toolName: this.toolName,
      status: this.status,
      turn: this.turn,
      timestamp: this.timestamp,
      version: this.version,
    };
  }
}
