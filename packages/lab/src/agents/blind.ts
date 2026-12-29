import { ClaudeSDKAgent } from "@mastra/claude"
import { LAB_MODEL } from "./research-agents.ts"

export const BLIND_PROMPT =
  "Dry-lab statistical forecasting. Only use supplied counts. No external sources, interventions, clinical advice or protocols. Give a hypothesis, never a discovery claim. Return only valid JSON."

export const blindOptions = () => ({
  model: LAB_MODEL,
  tools: [],
  settingSources: [],
  strictMcpConfig: true,
  persistSession: false,
  canUseTool: async () =>
    ({ behavior: "deny", message: "Forecast from supplied data only." }) as const,
  maxTurns: 2,
  systemPrompt: { type: "custom" as const, prompt: BLIND_PROMPT },
})

export const blindForecaster = (id: string, name: string, description: string) =>
  new ClaudeSDKAgent({ id, name, description, sdkOptions: blindOptions() })
