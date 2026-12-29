import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { Mastra } from "@mastra/core"
import { LibSQLStore } from "@mastra/libsql"
import { PinoLogger } from "@mastra/loggers"
import { MastraStorageExporter, Observability } from "@mastra/observability"
import { researchAgents } from "../agents/research-agents.ts"
import { LAB_STORAGE_PATH } from "../paths.ts"
import {
  assumptionCoverageScorer,
  benchmarkFidelityScorer,
  citationGroundingScorer,
  dryLabScopeScorer,
  hedgedClaimsScorer,
  terminationShippedScorer,
  verificationStandardScorer,
} from "../scorers/index.ts"
import { regenLabTools } from "../tools/mastra-tools.ts"
import { benchmarkSweepWorkflow } from "../workflows/benchmark-sweep.ts"
import { fibulaAgents, fibulaWorkflow } from "../workflows/fibula.ts"
import { macrophageWorkflow, signalAgents } from "../workflows/macrophage.ts"
import { remodelingAgents, remodelingWorkflow } from "../workflows/remodeling.ts"
import { researchLoopWorkflow } from "../workflows/research-loop.ts"

mkdirSync(dirname(LAB_STORAGE_PATH), { recursive: true })

export const constitutionScorers = {
  "dry-lab-scope": dryLabScopeScorer,
  "citation-grounding": citationGroundingScorer,
  "verification-standard": verificationStandardScorer,
  "assumption-coverage": assumptionCoverageScorer,
  "benchmark-fidelity": benchmarkFidelityScorer,
  "hedged-claims": hedgedClaimsScorer,
  "termination-shipped": terminationShippedScorer,
}

export const labStorage = new LibSQLStore({
  id: "regen-lab-storage",
  url: `file:${LAB_STORAGE_PATH}`,
})

export const mastra = new Mastra({
  agents: { ...researchAgents, ...fibulaAgents, ...remodelingAgents, ...signalAgents },
  workflows: {
    macrophageWorkflow,
    remodelingWorkflow,
    fibulaWorkflow,
    researchLoopWorkflow,
    benchmarkSweepWorkflow,
  },
  tools: regenLabTools,
  scorers: constitutionScorers,
  storage: labStorage,
  logger: new PinoLogger({ name: "regen-lab", level: "info" }),
  observability: new Observability({
    configs: {
      default: {
        serviceName: "regen-lab",
        exporters: [new MastraStorageExporter()],
      },
    },
  }),
})
