import { createScorer, notScorable } from "@mastra/core/evals"
import { loadAssumptions, registeredParameters } from "../capabilities/evidence.ts"
import { scoreOf, textOf } from "./text.ts"

const PARAMETER_PATTERN = /\b(?:model|population)\.[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)+/g
const ASSUMPTION_PATTERN = /\bA\d+-[a-z0-9-]+\b/g

export interface CoverageAnalysis {
  readonly parameters: readonly string[]
  readonly covered: readonly string[]
  readonly uncovered: readonly string[]
  readonly citedAssumptions: readonly string[]
  readonly unknownAssumptions: readonly string[]
}

export const analyseCoverage = (text: string): CoverageAnalysis => {
  const parameters = [...new Set([...text.matchAll(PARAMETER_PATTERN)].map((match) => match[0]))]
  const registered = registeredParameters()
  const loaded = loadAssumptions()
  const knownIds = new Set(loaded.ok ? loaded.assumptions.map((entry) => entry.id) : [])
  const citedAssumptions = [
    ...new Set([...text.matchAll(ASSUMPTION_PATTERN)].map((match) => match[0])),
  ]
  return {
    parameters,
    covered: parameters.filter((parameter) => registered.has(parameter)),
    uncovered: parameters.filter((parameter) => !registered.has(parameter)),
    citedAssumptions,
    unknownAssumptions: citedAssumptions.filter((id) => !knownIds.has(id)),
  }
}

export const assumptionCoverageScorer = createScorer({
  id: "assumption-coverage",
  name: "Assumption coverage",
  description:
    "Constitution Article II.1: every model parameter named in the output is registered against an assumption, and every assumption id cited exists.",
})
  .analyze(({ run }) => analyseCoverage(textOf(run.output)))
  .generateScore(({ results }) => {
    const analysis = results.analyzeStepResult
    const checked = analysis.parameters.length + analysis.citedAssumptions.length
    if (checked === 0) {
      return notScorable("the output names no model parameter and cites no assumption")
    }
    const passing =
      analysis.covered.length +
      (analysis.citedAssumptions.length - analysis.unknownAssumptions.length)
    return scoreOf(passing, checked)
  })
  .generateReason(({ results }) => {
    const analysis = results.analyzeStepResult
    const problems = [
      ...analysis.uncovered.map((parameter) => `unregistered parameter ${parameter}`),
      ...analysis.unknownAssumptions.map((id) => `unknown assumption ${id}`),
    ]
    return problems.length === 0
      ? "every parameter named is registered and every assumption cited exists"
      : problems.join("; ")
  })
