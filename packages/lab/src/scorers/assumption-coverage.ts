import { createScorer, notScorable } from "@mastra/core/evals"
import { loadAssumptions } from "../capabilities/evidence.ts"
import { scoreOf, textOf } from "./text.ts"

const PARAMETER_PATTERN = /\b(?:model|population)(?:\.[a-z][a-zA-Z0-9]*)+/g
const ASSUMPTION_PATTERN = /\bA\d+-[a-z0-9-]+\b/g

const RUN_SETTINGS = /^model\.run\./

export type CoverageAnalysis =
  | {
      readonly ok: true
      readonly parameters: readonly string[]
      readonly covered: readonly string[]
      readonly uncovered: readonly string[]
      readonly citedAssumptions: readonly string[]
      readonly unknownAssumptions: readonly string[]
    }
  | { readonly ok: false; readonly issues: readonly string[] }

export const analyseCoverage = (text: string): CoverageAnalysis => {
  const loaded = loadAssumptions()
  if (!loaded.ok) return { ok: false, issues: loaded.issues }
  const registered = new Set(loaded.assumptions.flatMap((entry) => entry.params))
  const knownIds = new Set(loaded.assumptions.map((entry) => entry.id))
  const parameters = [
    ...new Set([...text.matchAll(PARAMETER_PATTERN)].map((match) => match[0])),
  ].filter((parameter) => !RUN_SETTINGS.test(parameter))
  const citedAssumptions = [
    ...new Set([...text.matchAll(ASSUMPTION_PATTERN)].map((match) => match[0])),
  ]
  return {
    ok: true,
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
    "Constitution Article II.1: every model parameter named in the output is registered against an assumption, and every assumption id cited exists. Run settings under model.run are not biological rules and are not required to be registered.",
})
  .preprocess(({ run }) => {
    const analysis = analyseCoverage(textOf(run.output))
    if (!analysis.ok) {
      return notScorable(`the evidence registry does not parse: ${analysis.issues.join("; ")}`)
    }
    return analysis.parameters.length + analysis.citedAssumptions.length === 0
      ? notScorable("the output names no model parameter and cites no assumption")
      : analysis
  })
  .generateScore(({ results }) => {
    const analysis = results.preprocessStepResult
    const checked = analysis.parameters.length + analysis.citedAssumptions.length
    const passing =
      analysis.covered.length +
      (analysis.citedAssumptions.length - analysis.unknownAssumptions.length)
    return scoreOf(passing, checked)
  })
  .generateReason(({ results }) => {
    const analysis = results.preprocessStepResult
    const problems = [
      ...analysis.uncovered.map((parameter) => `unregistered parameter ${parameter}`),
      ...analysis.unknownAssumptions.map((id) => `unknown assumption ${id}`),
    ]
    return problems.length === 0
      ? "every parameter named is registered and every assumption cited exists"
      : problems.join("; ")
  })
