import { createScorer, notScorable } from "@mastra/core/evals"
import { extractCitations, verifyCitation } from "../capabilities/literature.ts"
import { scoreOf, textOf } from "./text.ts"

export interface GroundingAnalysis {
  readonly recorded: readonly string[]
  readonly unrecorded: readonly string[]
  readonly uncheckable: readonly string[]
  readonly total: number
}

export const analyseGrounding = (text: string): GroundingAnalysis => {
  const { dois, pmids, narrative } = extractCitations(text)
  const identifiers = [...dois, ...pmids]
  const verdicts = identifiers.map((reference) => verifyCitation(reference))
  const recorded = verdicts.filter((verdict) => verdict.known).map((verdict) => verdict.reference)
  const unrecorded = verdicts
    .filter((verdict) => !verdict.known)
    .map((verdict) => verdict.reference)
  return {
    recorded,
    unrecorded,
    uncheckable: narrative,
    total: identifiers.length + narrative.length,
  }
}

export const citationGroundingScorer = createScorer({
  id: "citation-grounding",
  name: "Citation grounding",
  description:
    "Constitution Article II.4: every reference in the output is one this repository records. A reference it cannot find, and one given only as an author and year, are both unusable as evidence until read and registered.",
})
  .preprocess(({ run }) => {
    const analysis = analyseGrounding(textOf(run.output))
    return analysis.total === 0 ? notScorable("the output cites no reference") : analysis
  })
  .generateScore(({ results }) =>
    scoreOf(results.preprocessStepResult.recorded.length, results.preprocessStepResult.total),
  )
  .generateReason(({ results }) => {
    const analysis = results.preprocessStepResult
    const problems = [
      analysis.unrecorded.length === 0
        ? ""
        : `not recorded here, so not evidence until read and registered: ${analysis.unrecorded.join(", ")}`,
      analysis.uncheckable.length === 0
        ? ""
        : `given only as an author and year, so nothing can check it: ${analysis.uncheckable.join(", ")}`,
    ].filter((problem) => problem !== "")
    return problems.length === 0
      ? `all ${analysis.total} reference(s) are recorded in this repository`
      : problems.join("; ")
  })
