import { createScorer, notScorable } from "@mastra/core/evals"
import { OUTCOMES } from "@regen-lab/core"
import { z } from "zod"
import { scoreOf } from "./text.ts"

const outcome = z.enum(OUTCOMES)

const groundTruthSchema = z.object({ expectedOutcome: outcome })

const observedSchema = z.object({
  scenario: z.string().default(""),
  outcomes: z.array(outcome).min(1),
})

export type FidelityPreparation =
  | {
      readonly ok: true
      readonly scenario: string
      readonly expected: z.output<typeof outcome>
      readonly observed: readonly z.output<typeof outcome>[]
    }
  | { readonly ok: false; readonly reason: string }

export const prepareFidelity = (output: unknown, groundTruth: unknown): FidelityPreparation => {
  const expected = groundTruthSchema.safeParse(groundTruth)
  if (!expected.success) {
    return { ok: false, reason: "the item declares no expected benchmark outcome" }
  }
  const observed = observedSchema.safeParse(output)
  if (!observed.success) {
    return { ok: false, reason: "the target reported no outcome to compare" }
  }
  return {
    ok: true,
    scenario: observed.data.scenario,
    expected: expected.data.expectedOutcome,
    observed: observed.data.outcomes,
  }
}

export const benchmarkFidelityScorer = createScorer({
  id: "benchmark-fidelity",
  name: "Benchmark fidelity",
  description:
    "Constitution Article III: the outcome the target reported matches the benchmark's expected outcome on every seed. Scores what the target produced, never a fresh run of its own.",
})
  .preprocess(({ run }) => {
    const prepared = prepareFidelity(run.output, run.groundTruth)
    return prepared.ok ? prepared : notScorable(prepared.reason)
  })
  .generateScore(({ results }) => {
    const prepared = results.preprocessStepResult
    const agreeing = prepared.observed.filter((entry) => entry === prepared.expected).length
    return scoreOf(agreeing, prepared.observed.length)
  })
  .generateReason(({ results }) => {
    const prepared = results.preprocessStepResult
    const disagreeing = [...new Set(prepared.observed.filter((e) => e !== prepared.expected))]
    const name = prepared.scenario === "" ? "the scenario" : prepared.scenario
    return disagreeing.length === 0
      ? `${name} produced ${prepared.expected} on all ${prepared.observed.length} seed(s)`
      : `${name} expected ${prepared.expected} but produced ${disagreeing.join(", ")}. A benchmark that changes outcome is a change in what the model claims about biology.`
  })
