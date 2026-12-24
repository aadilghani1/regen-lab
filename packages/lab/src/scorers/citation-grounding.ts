import { createScorer, notScorable } from "@mastra/core/evals"
import { extractCitations, verifyCitation } from "../capabilities/literature.ts"
import { scoreOf, textOf } from "./text.ts"

export interface GroundingAnalysis {
  readonly references: readonly string[]
  readonly known: readonly string[]
  readonly invented: readonly string[]
}

export const analyseGrounding = (text: string): GroundingAnalysis => {
  const { dois, pmids } = extractCitations(text)
  const references = [...dois, ...pmids]
  const verdicts = references.map((reference) => verifyCitation(reference))
  return {
    references,
    known: verdicts.filter((verdict) => verdict.known).map((verdict) => verdict.reference),
    invented: verdicts.filter((verdict) => !verdict.known).map((verdict) => verdict.reference),
  }
}

export const citationGroundingScorer = createScorer({
  id: "citation-grounding",
  name: "Citation grounding",
  description:
    "Constitution Article II.4: every DOI or PMID in the output resolves to a citation this repository already records.",
})
  .analyze(({ run }) => analyseGrounding(textOf(run.output)))
  .generateScore(({ results }) => {
    const analysis = results.analyzeStepResult
    if (analysis.references.length === 0) {
      return notScorable("the output cites no DOI or PMID")
    }
    return scoreOf(analysis.known.length, analysis.references.length)
  })
  .generateReason(({ results, score }) => {
    const analysis = results.analyzeStepResult
    return analysis.invented.length === 0
      ? `all ${analysis.references.length} reference(s) are recorded in this repository`
      : `score ${score}: unrecorded reference(s) ${analysis.invented.join(", ")}. Article II.4 requires an unfindable citation to become a hypothesis.`
  })
