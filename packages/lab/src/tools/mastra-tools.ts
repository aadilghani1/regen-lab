import { createTool } from "@mastra/core/tools"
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

export const toMastraTool = <Shape extends z.ZodRawShape>(spec: ToolSpec<Shape>) =>
  createTool({
    id: spec.id,
    description: spec.description,
    inputSchema: z.object(spec.shape),
    execute: async (inputData) => spec.run(inputData),
  })

export const regenLabTools = {
  compare_fibula: toMastraTool(compareFibulaTool),
  list_scenarios: toMastraTool(listScenariosTool),
  run_scenario: toMastraTool(runScenarioTool),
  sweep_parameter: toMastraTool(sweepParameterTool),
  verify_benchmarks: toMastraTool(verifyBenchmarksTool),
  audit_evidence: toMastraTool(auditEvidenceTool),
  get_assumption: toMastraTool(getAssumptionTool),
  verify_citation: toMastraTool(verifyCitationTool),
  list_findings: toMastraTool(listFindingsTool),
  list_literature_notes: toMastraTool(listNotesTool),
  search_literature: toMastraTool(searchLiteratureTool),
}
