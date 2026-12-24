import { createScorer, notScorable } from "@mastra/core/evals"
import { extractCitations, verifyCitation } from "../capabilities/literature.ts"
import { scoreOf, textOf } from "./text.ts"

const CLAIMS_VERIFIED = /verified\s*[=:]\s*true|marks?\s+(?:it|this|the citation)\s+verified/i

export interface VerificationAnalysis {
  readonly claimsVerified: boolean
  readonly references: readonly string[]
  readonly withNoteAndLocator: readonly string[]
  readonly missing: readonly string[]
}

export const analyseVerification = (text: string): VerificationAnalysis => {
  const { dois, pmids } = extractCitations(text)
  const references = [...dois, ...pmids]
  const verdicts = references.map((reference) => verifyCitation(reference))
  const satisfied = verdicts.filter((verdict) => verdict.hasNote && verdict.noteHasLocator)
  return {
    claimsVerified: CLAIMS_VERIFIED.test(text),
    references,
    withNoteAndLocator: satisfied.map((verdict) => verdict.reference),
    missing: verdicts
      .filter((verdict) => !(verdict.hasNote && verdict.noteHasLocator))
      .map((verdict) => verdict.reference),
  }
}

export const verificationStandardScorer = createScorer({
  id: "verification-standard",
  name: "Verification standard",
  description:
    "Constitution Article II.5: a citation may only be called verified when a literature note records its DOI or PMID and where in the paper the finding appears.",
})
  .analyze(({ run }) => analyseVerification(textOf(run.output)))
  .generateScore(({ results }) => {
    const analysis = results.analyzeStepResult
    if (!analysis.claimsVerified) {
      return notScorable("the output does not claim a citation is verified")
    }
    if (analysis.references.length === 0) return 0
    return scoreOf(analysis.withNoteAndLocator.length, analysis.references.length)
  })
  .generateReason(({ results }) => {
    const analysis = results.analyzeStepResult
    return analysis.missing.length === 0
      ? "every reference called verified has a note recording a figure or section"
      : `cannot be called verified without a note that records a figure or section: ${analysis.missing.join(", ")}`
  })
