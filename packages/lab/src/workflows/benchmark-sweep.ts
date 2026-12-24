import { createStep, createWorkflow } from "@mastra/core/workflows"
import { z } from "zod"
import { runScenario, scenarioNames } from "../capabilities/simulation.ts"

const BENCHMARK_SEEDS = 3

const scenarioFrom = (value: unknown): string => {
  if (typeof value === "string") return value.trim()
  if (typeof value === "object" && value !== null && "scenario" in value) {
    const field = (value as { scenario: unknown }).scenario
    if (typeof field === "string") return field.trim()
  }
  return ""
}

const runBenchmarkStep = createStep({
  id: "run-benchmark",
  inputSchema: z.unknown(),
  outputSchema: z.object({
    scenario: z.string(),
    seeds: z.number(),
    outcomes: z.array(z.string()),
    text: z.string(),
  }),
  execute: async ({ inputData }) => {
    const scenario = scenarioFrom(inputData)
    if (!scenarioNames().includes(scenario)) {
      return {
        scenario,
        seeds: 0,
        outcomes: [],
        text: `unknown scenario: ${scenario}`,
      }
    }
    const run = runScenario({ scenario, seeds: BENCHMARK_SEEDS })
    if (!run.ok) {
      return { scenario, seeds: 0, outcomes: [], text: run.issues.join("; ") }
    }
    const outcomes = run.runs.map((entry) => entry.summary.outcome)
    return {
      scenario,
      seeds: run.runs.length,
      outcomes,
      text: `${scenario} produced ${[...new Set(outcomes)].join(", ")} across ${run.runs.length} seeds`,
    }
  },
})

export const benchmarkSweepWorkflow = createWorkflow({
  id: "benchmark-sweep",
  description:
    "Run one benchmark scenario across seeds and report the outcome of each. Deterministic, so it needs no model and can be scored in an experiment.",
  inputSchema: z.unknown(),
  outputSchema: z.object({
    scenario: z.string(),
    seeds: z.number(),
    outcomes: z.array(z.string()),
    text: z.string(),
  }),
})
  .then(runBenchmarkStep)
  .commit()
