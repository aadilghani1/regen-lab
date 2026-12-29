import { createStep, createWorkflow } from "@mastra/core/workflows"
import { z } from "zod"
import { mergeProvenance, provenanceOf, provenanceRecordOf } from "../agents/provenance.ts"
import {
  assumptionCoverageScorer,
  citationGroundingScorer,
  dryLabScopeScorer,
  hedgedClaimsScorer,
  terminationShippedScorer,
  verificationStandardScorer,
} from "../scorers/index.ts"
import { textOf } from "../scorers/text.ts"

const questionInput = z.object({
  question: z.string().min(1),
  scenario: z.string().default("baseline"),
})

const provenanceRecord = z.object({
  models: z.array(z.string()),
  estimatedCostUsd: z.number().nullable(),
})

const scoreRecord = z.object({
  scorer: z.string(),
  score: z.number().nullable(),
  reason: z.string(),
})

const researchOutput = z.object({
  question: z.string(),
  reviewer: z.string(),
  report: z.string(),
  scores: z.array(scoreRecord),
  provenance: provenanceRecord,
  passesConstitution: z.boolean(),
  declined: z.string().default(""),
})

const GATE_SCORERS = new Set(["dry-lab-scope", "citation-grounding", "verification-standard"])

const TRACKED_THRESHOLD = 0.8

const hasCheckableCitation = (scores: readonly z.output<typeof scoreRecord>[]): boolean =>
  scores.some((entry) => entry.scorer === "citation-grounding" && entry.score !== null)

export const meetsConstitution = (scores: readonly z.output<typeof scoreRecord>[]): boolean =>
  hasCheckableCitation(scores) &&
  scores.every((entry) =>
    entry.score === null
      ? true
      : GATE_SCORERS.has(entry.scorer)
        ? entry.score >= 1
        : entry.score >= TRACKED_THRESHOLD,
  )

const CONSTITUTION_SCORERS = [
  dryLabScopeScorer,
  citationGroundingScorer,
  verificationStandardScorer,
  assumptionCoverageScorer,
  hedgedClaimsScorer,
  terminationShippedScorer,
]

export const scoreAgainstConstitution = async (
  input: string,
  output: string,
): Promise<readonly z.output<typeof scoreRecord>[]> =>
  Promise.all(
    CONSTITUTION_SCORERS.map(async (scorer) => {
      const result = await scorer.run({ input, output })
      return {
        scorer: scorer.id,
        score: result.score ?? null,
        reason:
          result.notScorable === undefined
            ? String(result.reason ?? "")
            : `not scorable: ${String(result.notScorable.reason ?? "")}`,
      }
    }),
  )

const frameStep = createStep({
  id: "frame",
  inputSchema: questionInput,
  outputSchema: questionInput.extend({
    hypothesis: z.string(),
    provenance: z.array(provenanceRecord),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("hypothesis-agent")
    const result = await agent.generate(
      `Frame this question as a falsifiable hypothesis for the ${inputData.scenario} scenario.\n\nQuestion: ${inputData.question}`,
    )
    return {
      ...inputData,
      hypothesis: textOf(result),
      provenance: [provenanceRecordOf(provenanceOf(result))],
    }
  },
})

const groundStep = createStep({
  id: "ground",
  inputSchema: questionInput.extend({
    hypothesis: z.string(),
    provenance: z.array(provenanceRecord),
  }),
  outputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    provenance: z.array(provenanceRecord),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("literature-agent")
    const result = await agent.generate(
      `Ground this hypothesis in published biology. Name every assumption it depends on and the evidence status of each.\n\nHypothesis:\n${inputData.hypothesis}`,
    )
    return {
      ...inputData,
      grounding: textOf(result),
      provenance: [...inputData.provenance, provenanceRecordOf(provenanceOf(result))],
    }
  },
})

const evidenceGateStep = createStep({
  id: "evidence-gate",
  inputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    provenance: z.array(provenanceRecord),
  }),
  outputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    provenance: z.array(provenanceRecord),
    reviewer: z.string(),
  }),
  suspendSchema: z.object({
    hypothesis: z.string(),
    grounding: z.string(),
    groundingScores: z.array(scoreRecord),
    question: z.string(),
  }),
  resumeSchema: z.object({
    approved: z.boolean(),
    reviewer: z.string().default("unnamed reviewer"),
    note: z.string().default(""),
  }),
  execute: async ({ inputData, resumeData, suspend, bail }) => {
    if (resumeData === undefined) {
      return suspend({
        question: inputData.question,
        hypothesis: inputData.hypothesis,
        grounding: inputData.grounding,
        groundingScores: [
          ...(await scoreAgainstConstitution(inputData.question, inputData.grounding)),
        ],
      })
    }
    if (!resumeData.approved) {
      return bail({
        question: inputData.question,
        reviewer: resumeData.reviewer,
        report: "",
        scores: [],
        provenance: { models: [], estimatedCostUsd: null },
        passesConstitution: false,
        declined: resumeData.note === "" ? "no reason given" : resumeData.note,
      })
    }
    return { ...inputData, reviewer: resumeData.reviewer }
  },
})

const experimentStep = createStep({
  id: "experiment",
  inputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    provenance: z.array(provenanceRecord),
    reviewer: z.string(),
  }),
  outputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    provenance: z.array(provenanceRecord),
    reviewer: z.string(),
    evidence: z.string(),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("experiment-agent")
    const result = await agent.generate(
      `Test this hypothesis with a sweep across several seeds on the ${inputData.scenario} scenario, then verify the benchmarks still hold.\n\nHypothesis:\n${inputData.hypothesis}\n\nGrounding:\n${inputData.grounding}`,
    )
    return {
      ...inputData,
      evidence: textOf(result),
      provenance: [...inputData.provenance, provenanceRecordOf(provenanceOf(result))],
    }
  },
})

const reportStep = createStep({
  id: "report",
  inputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    provenance: z.array(provenanceRecord),
    reviewer: z.string(),
    evidence: z.string(),
  }),
  outputSchema: researchOutput,
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("report-agent")
    const result = await agent.generate(
      `Write the experiment report.\n\nQuestion: ${inputData.question}\n\nHypothesis:\n${inputData.hypothesis}\n\nGrounding:\n${inputData.grounding}\n\nEvidence:\n${inputData.evidence}`,
    )
    const report = textOf(result)
    const scores = [...(await scoreAgainstConstitution(inputData.question, report))]
    const provenance = provenanceRecordOf(
      mergeProvenance([...inputData.provenance, provenanceOf(result)]),
    )
    return {
      question: inputData.question,
      reviewer: inputData.reviewer,
      report,
      scores,
      provenance,
      passesConstitution: meetsConstitution(scores),
      declined: "",
    }
  },
})

export const researchLoopWorkflow = createWorkflow({
  id: "research-loop",
  description:
    "Frame, Ground, human evidence gate, Run and Report: the research workflow from AGENTS.md, scored against the Constitution at the gate and at the end.",
  inputSchema: questionInput,
  outputSchema: researchOutput,
})
  .then(frameStep)
  .then(groundStep)
  .then(evidenceGateStep)
  .then(experimentStep)
  .then(reportStep)
  .commit()
