import { ClaudeSDKAgent } from "@mastra/claude"
import { createStep, createWorkflow } from "@mastra/core/workflows"
import { z } from "zod"
import { provenanceOf, provenanceRecordOf } from "../agents/provenance.ts"
import { LAB_MODEL } from "../agents/research-agents.ts"
import { fibulaStudy, gaps, pair, proposal } from "../capabilities/fibula.ts"
import { textOf } from "../scorers/text.ts"

const role = {
  gradual:
    "Propose a gradual explanation. The probability decrease between 20 and 40 must be at most 0.40.",
  transition:
    "Propose an abrupt transition. The probability decrease between 20 and 40 must exceed 0.40.",
}
type Role = keyof typeof role

const forecaster = (name: Role) =>
  new ClaudeSDKAgent({
    id: "fibula-" + name,
    name: "Fibula " + name,
    description: role[name],
    sdkOptions: {
      model: LAB_MODEL,
      tools: [],
      settingSources: [],
      strictMcpConfig: true,
      persistSession: false,
      canUseTool: async () => ({ behavior: "deny", message: "Forecast from supplied data only." }),
      maxTurns: 2,
      systemPrompt: {
        type: "custom",
        prompt:
          "Dry-lab statistical forecasting. Only use supplied counts. No external sources, interventions, clinical advice or protocols. Give a hypothesis, never a discovery claim. Return only valid JSON.",
      },
    },
  })
export const fibulaAgents = {
  gradualForecaster: forecaster("gradual"),
  transitionForecaster: forecaster("transition"),
}

export const forecastPrompt = (name: Role) => {
  const { training } = fibulaStudy()
  return `Predict probability of spontaneous skeletal bridging (including cartilage) at three months for an axolotl fibula. Gap is percent of fibula length. Data: ${JSON.stringify(training)}.
${role[name]} Explain a possible biological reason and an alternative explanation without claiming causation. Specify a measurable refutation. No references or procedures.
Return exactly {"hypothesis":"...","alternative":"...","falsifier":"...","probabilities":[...]} with seven nonincreasing probabilities in [0,1] ordered by gap ${gaps.join(", ")}. No markdown.`
}

const request = z.strictObject({})
const response = z.object({
  plan: proposal,
  provenance: z.object({ models: z.array(z.string()), estimatedCostUsd: z.number().nullable() }),
  prompt: z.string(),
})

const predict = <R extends Role>(id: R) =>
  createStep({
    id,
    inputSchema: request,
    outputSchema: response,
    execute: async ({ mastra }) => {
      const prompt = forecastPrompt(id)
      const result = await mastra.getAgentById("fibula-" + id).generate(prompt)
      const json = textOf(result)
        .trim()
        .replace(/^\x60{3}(?:json)?\s*/i, "")
        .replace(/\s*\x60{3}$/, "")
      return {
        plan: proposal.parse(JSON.parse(json)),
        prompt,
        provenance: provenanceRecordOf(provenanceOf(result)),
      }
    },
  })

export const forecastRecord = z.object({ gradual: response, transition: response })
const validate = createStep({
  id: "validate-predictions",
  inputSchema: forecastRecord,
  outputSchema: forecastRecord,
  execute: async ({ inputData }) => {
    pair.parse({ gradual: inputData.gradual.plan, transition: inputData.transition.plan })
    return inputData
  },
})

export const fibulaWorkflow = createWorkflow({
  id: "fibula-forecasts",
  inputSchema: request,
  outputSchema: forecastRecord,
  description:
    "Generate rival predictions from two outer groups. Use lab:bone to archive and score them.",
})
  .parallel([predict("gradual"), predict("transition")])
  .then(validate)
  .commit()
