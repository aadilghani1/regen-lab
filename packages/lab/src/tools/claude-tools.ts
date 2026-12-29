import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk"
import { z } from "zod"
import {
  auditEvidenceTool,
  compareFibulaTool,
  getAssumptionTool,
  listFindingsTool,
  listNotesTool,
  listScenariosTool,
  runScenarioTool,
  searchLiteratureTool,
  sweepParameterTool,
  type ToolSpec,
  verifyBenchmarksTool,
  verifyCitationTool,
} from "./definitions.ts"

export const MCP_SERVER_NAME = "regen"

export const toClaudeTool = <Shape extends z.ZodRawShape>(spec: ToolSpec<Shape>) =>
  tool(spec.id, spec.description, spec.shape, async (input: unknown) => {
    const parsed = z.object(spec.shape).parse(input)
    return {
      content: [{ type: "text" as const, text: JSON.stringify(await spec.run(parsed), null, 2) }],
    }
  })

const claudeTools = [
  toClaudeTool(compareFibulaTool),
  toClaudeTool(listScenariosTool),
  toClaudeTool(runScenarioTool),
  toClaudeTool(sweepParameterTool),
  toClaudeTool(verifyBenchmarksTool),
  toClaudeTool(auditEvidenceTool),
  toClaudeTool(getAssumptionTool),
  toClaudeTool(verifyCitationTool),
  toClaudeTool(listFindingsTool),
  toClaudeTool(listNotesTool),
  toClaudeTool(searchLiteratureTool),
]

export const regenMcpServer = createSdkMcpServer({
  name: MCP_SERVER_NAME,
  version: "0.2.0",
  tools: claudeTools,
})

export const TOOL_IDS = [
  compareFibulaTool.id,
  listScenariosTool.id,
  runScenarioTool.id,
  sweepParameterTool.id,
  verifyBenchmarksTool.id,
  auditEvidenceTool.id,
  getAssumptionTool.id,
  verifyCitationTool.id,
  listFindingsTool.id,
  listNotesTool.id,
  searchLiteratureTool.id,
] as const

export const regenToolNames: readonly string[] = TOOL_IDS.map(
  (id) => `mcp__${MCP_SERVER_NAME}__${id}`,
)
