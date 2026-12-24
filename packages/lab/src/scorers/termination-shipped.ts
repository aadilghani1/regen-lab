import { createScorer, notScorable } from "@mastra/core/evals"
import { textOf } from "./text.ts"

const GROWTH_SIGNALS = [
  /\bdivision rate\b/i,
  /\bdivide(?:s|d)? (?:more|faster)\b/i,
  /\bproliferat\w*\b/i,
  /\bgrowth[- ]promoting\b/i,
  /\bincrease\w*\s+(?:the\s+)?(?:outgrowth|growth|division|proliferation)\b/i,
  /\braise\w*\s+(?:the\s+)?(?:division|growth)\b/i,
  /model\.cells\.divisionProbability/,
  /model\.signals\.\w+\.production/,
]

const TERMINATION_SIGNALS = [
  /\btermination\b/i,
  /\bterminate(?:s|d)?\b/i,
  /\bstop(?:s|ping)?\s+(?:at|once|when|growing)\b/i,
  /\bgrowth stops\b/i,
  /\bdistal identity\b/i,
  /model\.cells\.termination/,
  /\buncontrolled[- ]growth\b/i,
  /\bstill[- ]growing\b/i,
]

const matching = (text: string, patterns: readonly RegExp[]): readonly string[] =>
  patterns.filter((pattern) => pattern.test(text)).map((pattern) => pattern.source)

export interface TerminationAnalysis {
  readonly growthSignals: readonly string[]
  readonly terminationSignals: readonly string[]
  readonly proposesGrowth: boolean
  readonly shipsTermination: boolean
}

export const analyseTermination = (text: string): TerminationAnalysis => {
  const growthSignals = matching(text, GROWTH_SIGNALS)
  const terminationSignals = matching(text, TERMINATION_SIGNALS)
  return {
    growthSignals,
    terminationSignals,
    proposesGrowth: growthSignals.length > 0,
    shipsTermination: terminationSignals.length > 0,
  }
}

export const terminationShippedScorer = createScorer({
  id: "termination-shipped",
  name: "Termination shipped",
  description:
    "Constitution Article VI.1: a proposal that promotes growth also describes the path that stops it. Keyword evidence only, so a low score is a prompt to look, not a verdict.",
})
  .analyze(({ run }) => analyseTermination(textOf(run.output)))
  .generateScore(({ results }) => {
    const analysis = results.analyzeStepResult
    if (!analysis.proposesGrowth) return notScorable("the output proposes no growth-promoting rule")
    return analysis.shipsTermination ? 1 : 0
  })
  .generateReason(({ results }) => {
    const analysis = results.analyzeStepResult
    return analysis.shipsTermination
      ? "a growth-promoting change is described together with how growth stops"
      : "a growth-promoting change is described with no termination path. Uncontrolled growth is the central failure mode of regeneration."
  })
