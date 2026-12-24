import { createStep, createWorkflow } from "@mastra/core/workflows"
import { z } from "zod"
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

const scoreRecord = z.object({
  scorer: z.string(),
  score: z.number().nullable(),
  reason: z.string(),
})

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
  outputSchema: questionInput.extend({ hypothesis: z.string() }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("hypothesis-agent")
    const result = await agent.generate(
      `Frame this question as a falsifiable hypothesis for the ${inputData.scenario} scenario.\n\nQuestion: ${inputData.question}`,
    )
    return { ...inputData, hypothesis: textOf(result) }
  },
})

const groundStep = createStep({
  id: "ground",
  inputSchema: questionInput.extend({ hypothesis: z.string() }),
  outputSchema: questionInput.extend({ hypothesis: z.string(), grounding: z.string() }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("literature-agent")
    const result = await agent.generate(
      `Ground this hypothesis in published biology. Name every assumption it depends on and the evidence status of each.\n\nHypothesis:\n${inputData.hypothesis}`,
    )
    return { ...inputData, grounding: textOf(result) }
  },
})

const evidenceGateStep = createStep({
  id: "evidence-gate",
  inputSchema: questionInput.extend({ hypothesis: z.string(), grounding: z.string() }),
  outputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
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
  execute: async ({ inputData, resumeData, suspend }) => {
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
      throw new Error(
        `a human declined the grounding for this question: ${resumeData.note === "" ? "no reason given" : resumeData.note}`,
      )
    }
    return { ...inputData, reviewer: resumeData.reviewer }
  },
})

const experimentStep = createStep({
  id: "experiment",
  inputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    reviewer: z.string(),
  }),
  outputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    reviewer: z.string(),
    evidence: z.string(),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("experiment-agent")
    const result = await agent.generate(
      `Test this hypothesis with a sweep across several seeds on the ${inputData.scenario} scenario, then verify the benchmarks still hold.\n\nHypothesis:\n${inputData.hypothesis}\n\nGrounding:\n${inputData.grounding}`,
    )
    return { ...inputData, evidence: textOf(result) }
  },
})

const reportStep = createStep({
  id: "report",
  inputSchema: questionInput.extend({
    hypothesis: z.string(),
    grounding: z.string(),
    reviewer: z.string(),
    evidence: z.string(),
  }),
  outputSchema: z.object({
    question: z.string(),
    reviewer: z.string(),
    report: z.string(),
    scores: z.array(scoreRecord),
    passesConstitution: z.boolean(),
  }),
  execute: async ({ inputData, mastra }) => {
    const agent = mastra.getAgentById("report-agent")
    const result = await agent.generate(
      `Write the experiment report.\n\nQuestion: ${inputData.question}\n\nHypothesis:\n${inputData.hypothesis}\n\nGrounding:\n${inputData.grounding}\n\nEvidence:\n${inputData.evidence}`,
    )
    const report = textOf(result)
    const scores = [...(await scoreAgainstConstitution(inputData.question, report))]
    return {
      question: inputData.question,
      reviewer: inputData.reviewer,
      report,
      scores,
      passesConstitution: scores.every((entry) => entry.score === null || entry.score >= 1),
    }
  },
})

export const researchLoopWorkflow = createWorkflow({
  id: "research-loop",
  description:
    "Frame, Ground, human evidence gate, Run and Report: the research workflow from AGENTS.md, scored against the Constitution at the gate and at the end.",
  inputSchema: questionInput,
  outputSchema: z.object({
    question: z.string(),
    reviewer: z.string(),
    report: z.string(),
    scores: z.array(scoreRecord),
    passesConstitution: z.boolean(),
  }),
})
  .then(frameStep)
  .then(groundStep)
  .then(evidenceGateStep)
  .then(experimentStep)
  .then(reportStep)
  .commit()
