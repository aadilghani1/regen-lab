import { createStep, createWorkflow } from "@mastra/core/workflows"
import { z } from "zod"
import { blindForecaster } from "../agents/blind.ts"
import { provenanceOf, provenanceRecordOf } from "../agents/provenance.ts"
import { textOf } from "../scorers/text.ts"

const routes = { Tgfb1: "Tgfbr1 and Tgfbr2", Igf1: "Igf1r", Pdgfb: "Pdgfrb" }
const agent = (gene: keyof typeof routes) =>
  blindForecaster(
    "signal-" + gene,
    gene,
    "Examine whether macrophage " + gene + " could signal to connective tissue.",
  )
export const signalAgents = {
  tgfAgent: agent("Tgfb1"),
  igfAgent: agent("Igf1"),
  pdgfAgent: agent("Pdgfb"),
}
const input = z.strictObject({})
const claim = z.string().trim().min(12).max(500)
export const signalPlan = z.strictObject({
  mechanism: claim,
  rival: claim,
  falsifier: claim,
  digit: z.boolean(),
  callus: z.boolean(),
  axolotl: z.boolean(),
  perfusion: z.boolean(),
})
const answer = z.object({
  plan: signalPlan,
  prompt: z.string(),
  provenance: z.object({ models: z.array(z.string()), estimatedCostUsd: z.number().nullable() }),
})
const predict = <T extends keyof typeof routes>(id: T) =>
  createStep({
    id,
    inputSchema: input,
    outputSchema: answer,
    execute: async ({ mastra }) => {
      const prompt = `Develop a falsifiable hypothesis about macrophage ${id} signaling to connective tissue through ${routes[id]} in skeletal repair. Consider a rival cellular source. No protocols or interventions. Predict from biological reasoning without looking up data. Return only JSON with exactly these keys.
mechanism, rival, falsifier: each one sentence under 35 words.
digit, callus, axolotl: booleans. Predict whether in most measured samples macrophage-like cells have at least twofold ligand RNA per million vs all others and at least 5 positive cells AND each receptor is detectable in at least 5% of connective cells. Contexts: mouse regenerating digit days 11–17, mouse fracture callus days 4 and 7 with intact perfusion, axolotl limb days 3–23.
perfusion: boolean. Is macrophage-like ligand RNA per million higher with intact blood flow than ischemia on both callus days? RNA is only a proxy.`
      const result = await mastra.getAgentById("signal-" + id).generate(prompt)
      const plan = signalPlan.parse(
        JSON.parse(
          textOf(result)
            .trim()
            .replace(/^\x60{3}(?:json)?\s*/i, "")
            .replace(/\s*\x60{3}$/, ""),
        ),
      )
      return { plan, prompt, provenance: provenanceRecordOf(provenanceOf(result)) }
    },
  })
export const forecasts = z.strictObject({ Tgfb1: answer, Igf1: answer, Pdgfb: answer })
export const macrophageWorkflow = createWorkflow({
  id: "macrophage-signals",
  inputSchema: input,
  outputSchema: forecasts,
  description:
    "Predict ligand source, receptor detection and perfusion contrasts without access to the matrices.",
})
  .parallel([predict("Tgfb1"), predict("Igf1"), predict("Pdgfb")])
  .commit()
