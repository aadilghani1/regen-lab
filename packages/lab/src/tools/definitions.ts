import { europePmcSearchUrl, papersFromEuropePmc } from "@regen-lab/research"
import { z } from "zod"
import { assumptionById, auditEvidence, loadAssumptions } from "../capabilities/evidence.ts"
import { evaluateFibula, proposal } from "../capabilities/fibula.ts"
import { loadFindings, loadNotes, verifyCitation } from "../capabilities/literature.ts"
import {
  runScenario,
  scenarioCatalog,
  sweepScenario,
  verifyAllBenchmarks,
} from "../capabilities/simulation.ts"

export interface ToolSpec<Shape extends z.ZodRawShape> {
  readonly id: string
  readonly description: string
  readonly shape: Shape
  readonly run: (input: z.output<z.ZodObject<Shape>>) => Promise<unknown>
}

const spec = <Shape extends z.ZodRawShape>(definition: ToolSpec<Shape>): ToolSpec<Shape> =>
  definition

export const listScenariosTool = spec({
  id: "list_scenarios",
  description:
    "List the benchmark scenario catalog: each scenario's name, summary, expected outcome and the assumptions it rests on.",
  shape: {},
  run: async () => ({ scenarios: scenarioCatalog() }),
})

export const runScenarioTool = spec({
  id: "run_scenario",
  description:
    "Run a benchmark scenario across consecutive seeds and return the outcome summary for each seed. Deterministic for a given seed and configuration.",
  shape: {
    scenario: z.string().describe("catalog name, for example baseline or denervated"),
    seeds: z.number().int().min(1).max(25).default(3).describe("number of consecutive seeds"),
    overrides: z
      .record(z.string(), z.union([z.number(), z.boolean(), z.string()]))
      .default({})
      .describe('parameter overrides, for example {"model.treatment.denervate": true}'),
  },
  run: async ({ scenario, seeds, overrides }) => runScenario({ scenario, seeds, overrides }),
})

export const sweepParameterTool = spec({
  id: "sweep_parameter",
  description:
    "Sweep one model parameter across values and seeds, returning the outcome for every combination. Use this for any claim about robustness.",
  shape: {
    scenario: z.string(),
    parameter: z.string().describe("parameter path, for example model.treatment.exogenousProximal"),
    values: z.array(z.union([z.number(), z.boolean(), z.string()])).min(1),
    seeds: z.number().int().min(1).max(25).default(3),
  },
  run: async ({ scenario, parameter, values, seeds }) =>
    sweepScenario({ scenario, parameter, values, seeds }),
})

export const verifyBenchmarksTool = spec({
  id: "verify_benchmarks",
  description:
    "Run every benchmark and report whether each still reproduces its expected outcome on every seed. A disagreement is a change in what the model claims about biology.",
  shape: { seeds: z.number().int().min(1).max(25).default(3) },
  run: async ({ seeds }) => {
    const verdicts = verifyAllBenchmarks(seeds)
    return {
      verdicts,
      allAgree: verdicts.every((verdict) => verdict.agrees),
      disagreeing: verdicts.filter((verdict) => !verdict.agrees).map((verdict) => verdict.scenario),
    }
  },
})

export const auditEvidenceTool = spec({
  id: "audit_evidence",
  description:
    "Check the evidence registry: assumption counts by status, structural issues, and citations that are not yet verified against a literature note.",
  shape: {},
  run: async () => auditEvidence(),
})

export const getAssumptionTool = spec({
  id: "get_assumption",
  description:
    "Read one assumption from the evidence registry by id, with its statement, status, module, parameters and citations.",
  shape: { id: z.string().describe("assumption id, for example A1-nerve-dependence") },
  run: async ({ id }) => {
    const assumption = assumptionById(id)
    if (assumption !== null) return { found: true, assumption }
    const loaded = loadAssumptions()
    return {
      found: false,
      known: loaded.ok ? loaded.assumptions.map((entry) => entry.id) : [],
    }
  },
})

export const verifyCitationTool = spec({
  id: "verify_citation",
  description:
    "Check whether a DOI or PMID is already recorded in this repository, and whether a literature note records where in the paper the finding appears. Never present a citation this cannot find as established.",
  shape: { reference: z.string().describe("a DOI such as 10.1038/nature08152, or a PMID") },
  run: async ({ reference }) => verifyCitation(reference),
})

export const listFindingsTool = spec({
  id: "list_findings",
  description:
    "List recorded readings of primary papers: what the authors observed, the source DOI, the figure or section, and the proposed in-silico test.",
  shape: {},
  run: async () => ({ findings: loadFindings() }),
})

export const listNotesTool = spec({
  id: "list_literature_notes",
  description:
    "List the literature notes held in this repository, with the DOIs, PMIDs and assumption ids each one covers.",
  shape: {},
  run: async () => ({
    notes: loadNotes().map(({ text: _text, ...rest }) => rest),
  }),
})

export const searchLiteratureTool = spec({
  id: "search_literature",
  description:
    "Search Europe PMC for papers. Returns titles, authors, journals, DOIs and PMIDs. Reading the source is still required before a citation counts as verified.",
  shape: {
    query: z.string().min(1),
    limit: z.number().int().min(1).max(50).default(10),
  },
  run: async ({ query, limit }) => {
    const response = await fetch(europePmcSearchUrl(query, limit))
    if (!response.ok) {
      return { ok: false, issue: `Europe PMC returned ${response.status}` }
    }
    const papers = papersFromEuropePmc(await response.json())
    return papers === null
      ? { ok: false, issue: "Europe PMC returned an unexpected shape" }
      : { ok: true, papers }
  },
})

export const compareFibulaTool = spec({
  id: "compare_fibula",
  description:
    "Retrospective only. Score two rival bridging forecasts at 20% and 40% against Chen Table 3. Use lab:bone for tracked predictions. Never establishes discovery.",
  shape: { gradual: proposal, transition: proposal },
  run: async (input) => evaluateFibula(input),
})
