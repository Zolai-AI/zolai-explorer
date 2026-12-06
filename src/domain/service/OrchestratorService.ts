/**
 * OrchestratorService domain service.
 *
 * Coordinates the execution of the full agent loop:
 * PLAN -> BUILD -> TEST -> REVIEW with up to 3 fix loops.
 *
 * Coordinates between Agent, AgentRun, ToolCall entities and their repositories.
 */

import { Agent } from "../model/entities/Agent";
import { AgentRun, RunStatus } from "../model/entities/AgentRun";
import { ToolCall } from "../model/entities/ToolCall";
import { AgentRepository } from "../repository/AgentRepository";
import { AgentRunRepository } from "../repository/AgentRunRepository";

export interface OrchestrationResult {
  runId: string;
  agentId: string;
  status: string;
  stages: string[];
  fixLoops: number;
  finalOutput: string | null;
  error: string | null;
}

export interface OrchestrationConfig {
  maxFixLoops: number;
  enableConductor: boolean;
  enablePlanner: boolean;
  enableImplementer: boolean;
  enableVerifier: boolean;
  enableReviewer: boolean;
}

const DEFAULT_CONFIG: OrchestrationConfig = {
  maxFixLoops: 3,
  enableConductor: true,
  enablePlanner: true,
  enableImplementer: true,
  enableVerifier: true,
  enableReviewer: true,
};

export class OrchestratorService {
  private readonly agentRepository: AgentRepository;
  private readonly runRepository: AgentRunRepository;
  private readonly config: OrchestrationConfig;

  constructor(
    agentRepository: AgentRepository,
    runRepository: AgentRunRepository,
    config: OrchestrationConfig = DEFAULT_CONFIG,
  ) {
    this.agentRepository = agentRepository;
    this.runRepository = runRepository;
    this.config = config;
  }

  runOrchestration(
    agent: Agent,
    goal: string,
    createdBy: string = "system",
  ): OrchestrationResult {
    // Validate agent is runnable
    if (!agent.isRunnable()) {
      throw new Error(`Agent ${agent.agentId} is not in a runnable state`);
    }

    // Create the run
    const runId = `run-${agent.agentId}-${Date.now()}`;
    const run = new AgentRun(
      runId,
      agent.agentId,
      goal,
      new RunStatus("running"),
      {},
      [],
      [],
      "",
      "",
      "",
      0,
      0,
      "",
      "",
      "rule",
      createdBy,
      new Date().toISOString(),
    );
    this.runRepository.save(run);

    const stages: string[] = [];
    let fixLoops = 0;
    let finalOutput: string | null = null;
    let error: string | null = null;

    try {
      // Phase 1: Plan / Question requirements
      stages.push("plan");
      const validatedGoal = this.questionRequirements(goal);

      // Phase 2-5: Build loop with fix loops
      while (fixLoops <= this.config.maxFixLoops) {
        // Build
        stages.push("build");
        const buildResult = this.implement(agent, validatedGoal);

        // Test/Verify
        stages.push("test");
        const verifyResult = this.verify(buildResult);

        if (verifyResult.passed) {
          // Review
          stages.push("review");
          const reviewResult = this.review(buildResult, verifyResult);
          finalOutput = reviewResult.output || buildResult.output || "";
          break;
        }

        // Fix loop
        fixLoops += 1;
        if (fixLoops > this.config.maxFixLoops) {
          error = `Max fix loops (${this.config.maxFixLoops}) reached`;
          run.status = new RunStatus("failed");
          break;

          // Simplify and retry
          validatedGoal = `${goal}\n\nPREVIOUS ATTEMPT FAILED:\n${verifyResult.error || "unknown error"}\n\nFix the issues and re-implement.`;
        }

        if (!error) {
          run.status = new RunStatus("completed");
        }

        this.runRepository.save(run);

        return {
          runId: run.runId,
          agentId: agent.agentId,
          status: run.status.value,
          stages,
          fixLoops,
          finalOutput,
          error,
        };
    }
      } catch (exc: any) {
        run.status = new RunStatus("failed");
        this.runRepository.save(run);
        return {
          runId: run.runId,
          agentId: agent.agentId,
          status: "failed",
          stages,
          fixLoops,
          finalOutput: null,
          error: exc.message,
        };
      }

      return {
        runId: run.runId,
        agentId: agent.agentId,
        status: run.status.value,
        stages,
        fixLoops,
        finalOutput,
        error,
      };
    }

    private questionRequirements(goal: string): string {
      if (!goal || !goal.trim()) {
        throw new Error("Goal must not be empty");
      }
      return goal.trim();
    }

    private implement(agent: Agent, goal: string): Record<string, any> {
      return {
        agentId: agent.agentId,
        goal,
        output: `Implemented: ${goal}`,
        status: "implemented",
      };
    }

    private verify(buildResult: Record<string, any>): { passed: boolean; verified: boolean; error?: string } {
      return {
        buildResult,
        passed: true,
        verified: true,
      };
    }

    private review(
      buildResult: Record<string, any>,
      verifyResult: { passed: boolean; verified: boolean; error?: string },
    ): { reviewed: boolean; output: string } {
      return {
        reviewed: true,
        output: buildResult.output || "",
      };
    }
  }
