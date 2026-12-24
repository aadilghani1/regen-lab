import { createScorer, notScorable } from "@mastra/core/evals"
import type { Outcome } from "@regen-lab/core"
import { OUTCOMES } from "@regen-lab/core"
import { loadScenario, runScenario, scenarioNames } from "../capabilities/simulation.ts"
import { scoreOf, textOf } from "./text.ts"

const BENCHMARK_SEEDS = 3

const isOutcome = (value: string): value is Outcome =>
  (OUTCOMES as readonly string[]).includes(value)

const scenarioNameIn = (value: unknown): string | null => {
  const text = textOf(value)
  const direct = scenarioNames().find((name) => name === text.trim())
  if (direct !== undefined) return direct
  return scenarioNames().find((name) => text.includes(name)) ?? null
}

const expectedOutcomeIn = (value: unknown): Outcome | null => {
  const text = textOf(value).trim()
  if (isOutcome(text)) return text
  return OUTCOMES.find((outcome) => text.includes(outcome)) ?? null
}

export interface FidelityAnalysis {
  readonly scenario: string | null
  readonly expected: Outcome | null
  readonly observed: readonly Outcome[]
  readonly issues: readonly string[]
}

export const analyseFidelity = (
  scenarioValue: unknown,
  expectedValue: unknown,
  seeds = BENCHMARK_SEEDS,
): FidelityAnalysis => {
  const scenario = scenarioNameIn(scenarioValue)
  if (scenario === null) {
    return { scenario: null, expected: null, observed: [], issues: ["no known scenario named"] }
  }
  const loaded = loadScenario(scenario)
  const declared = loaded.ok ? (loaded.scenario.benchmark?.expectedOutcome ?? null) : null
  const expected = expectedOutcomeIn(expectedValue) ?? declared
  const run = runScenario({ scenario, seeds })
  return run.ok
    ? {
        scenario,
        expected,
        observed: run.runs.map((entry) => entry.summary.outcome),
        issues: [],
      }
    : { scenario, expected, observed: [], issues: run.issues }
}

export const benchmarkFidelityScorer = createScorer({
  id: "benchmark-fidelity",
  name: "Benchmark fidelity",
  description:
    "Constitution Article III: the scenario reproduces its benchmark outcome on every seed, so the model's biological claim still holds.",
})
  .analyze(({ run }) => analyseFidelity(run.input, run.groundTruth ?? run.output))
  .generateScore(({ results }) => {
    const analysis = results.analyzeStepResult
    if (analysis.scenario === null) return notScorable("no known scenario named in the input")
    if (analysis.expected === null) return notScorable("the scenario declares no benchmark outcome")
    if (analysis.observed.length === 0) return 0
    const agreeing = analysis.observed.filter((outcome) => outcome === analysis.expected).length
    return scoreOf(agreeing, analysis.observed.length)
  })
  .generateReason(({ results }) => {
    const analysis = results.analyzeStepResult
    if (analysis.scenario === null) return "no known scenario named in the input"
    const disagreeing = analysis.observed.filter((outcome) => outcome !== analysis.expected)
    return disagreeing.length === 0
      ? `${analysis.scenario} produced ${analysis.expected} on all ${analysis.observed.length} seed(s)`
      : `${analysis.scenario} expected ${analysis.expected} but produced ${[...new Set(disagreeing)].join(", ")}. A benchmark that changes outcome is a change in what the model claims about biology.`
  })
