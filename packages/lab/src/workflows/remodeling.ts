import { createStep, createWorkflow } from "@mastra/core/workflows"
import { z } from "zod"
import { blindForecaster } from "../agents/blind.ts"
import { provenanceOf, provenanceRecordOf } from "../agents/provenance.ts"
import { textOf } from "../scorers/text.ts"

const roles = {
  removal:
    "Consider removal of old mineralized matrix as a necessary source of regenerative signals.",
  coupling:
    "Consider separate macrophage support of differentiation and osteoclast remodeling for integration.",
  rival:
    "Develop your own competing biochemical explanation involving progenitor state or matrix composition.",
}
const makeAgent = (id: keyof typeof roles) => blindForecaster("remodel-" + id, id, roles[id])
export const remodelingAgents = {
  removal: makeAgent("removal"),
  coupling: makeAgent("coupling"),
  rival: makeAgent("rival"),
}

const input = z.strictObject({})
const direction = z.enum(["higher", "lower"])
export const predictions = z.strictObject({
  hypothesis: z.string().min(12).max(500),
  falsifier: z.string().min(12).max(500),
  axNew: z.boolean(),
  axWorseJoin: z.boolean(),
  mouseNew: z.boolean(),
  mouseWithoutMacrophages: z.boolean(),
  Mmp9: direction,
  Tgfb1: direction,
  Ctsk: direction,
  Acp5: direction,
  Dcstamp: direction,
  Runx2: direction,
  Sp7: direction,
  Bglap: direction,
})
const answer = z.object({
  prompt: z.string(),
  plan: predictions,
  provenance: z.object({ models: z.array(z.string()), estimatedCostUsd: z.number().nullable() }),
})
const step = <R extends keyof typeof roles>(id: R) =>
  createStep({
    id,
    inputSchema: input,
    outputSchema: answer,
    execute: async ({ mastra }) => {
      const prompt = `Why can bone regeneration fail? ${roles[id]} Propose your own specific mechanism. No protocols or interventions. Reason from the proposed mechanism only. No literature recall. Return only JSON with exactly these fields.
hypothesis and falsifier each under 45 words.
Booleans: axNew (new cartilage can appear beside an axolotl radius with zero measurable resorption), axWorseJoin (more joining defects with diminished resorption vs vehicle in axolotl), mouseNew (mouse digit bone volume recovers without detectable degradation when skin closes), mouseWithoutMacrophages (same recovery if macrophages are also missing).
For each mouse bulk RNA marker predict "higher" or "lower" log2 change from its own 0h baseline in regenerative vs nonregenerative digit tissue. Keys Mmp9 and Tgfb1 at day 3, Ctsk Acp5 Dcstamp at day 7, Runx2 Sp7 Bglap at day 14. Predictions are exploratory. No nested objects.`
      const result = await mastra.getAgentById("remodel-" + id).generate(prompt)
      const plan = predictions.parse(
        JSON.parse(
          textOf(result)
            .trim()
            .replace(/^\x60{3}(?:json)?\s*/i, "")
            .replace(/\s*\x60{3}$/, ""),
        ),
      )
      return { prompt, plan, provenance: provenanceRecordOf(provenanceOf(result)) }
    },
  })
export const forecasts = z.object({ removal: answer, coupling: answer, rival: answer })
export const remodelingWorkflow = createWorkflow({
  id: "remodeling",
  inputSchema: input,
  outputSchema: forecasts,
  description: "Independent mechanistic forecasts without access to the test observations.",
})
  .parallel([step("removal"), step("coupling"), step("rival")])
  .commit()
