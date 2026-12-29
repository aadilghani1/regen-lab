import { readFileSync } from "node:fs"
import {
  type Assumption,
  checkEvidence,
  type EvidenceIssue,
  parseEvidence,
  unverifiedCitations,
} from "@regen-lab/research"
import type { Scenario } from "@regen-lab/scenarios"
import { ASSUMPTIONS_PATH } from "../paths.ts"
import { loadScenario, scenarioNames } from "./simulation.ts"

export type AssumptionsResult =
  | { readonly ok: true; readonly assumptions: readonly Assumption[] }
  | { readonly ok: false; readonly issues: readonly string[] }

export const loadAssumptions = (): AssumptionsResult =>
  parseEvidence(readFileSync(ASSUMPTIONS_PATH, "utf8"))

const loadedScenarios = (): readonly Scenario[] =>
  scenarioNames().flatMap((name) => {
    const loaded = loadScenario(name)
    return loaded.ok ? [loaded.scenario] : []
  })

export interface EvidenceAudit {
  readonly assumptionCount: number
  readonly supported: number
  readonly hypotheses: number
  readonly issues: readonly EvidenceIssue[]
  readonly unverified: readonly { readonly assumption: string; readonly ref: string }[]
  readonly passes: boolean
}

export const auditEvidence = (): EvidenceAudit => {
  const loaded = loadAssumptions()
  if (!loaded.ok) {
    return {
      assumptionCount: 0,
      supported: 0,
      hypotheses: 0,
      issues: loaded.issues.map((problem) => ({ assumption: "(registry)", problem })),
      unverified: [],
      passes: false,
    }
  }
  const issues = checkEvidence(loaded.assumptions, loadedScenarios())
  return {
    assumptionCount: loaded.assumptions.length,
    supported: loaded.assumptions.filter((entry) => entry.status === "supported").length,
    hypotheses: loaded.assumptions.filter((entry) => entry.status === "hypothesis").length,
    issues,
    unverified: unverifiedCitations(loaded.assumptions),
    passes: issues.length === 0,
  }
}

export const assumptionById = (id: string): Assumption | null => {
  const loaded = loadAssumptions()
  if (!loaded.ok) return null
  return loaded.assumptions.find((entry) => entry.id === id) ?? null
}

export const assumptionsForModule = (module: string): readonly Assumption[] => {
  const loaded = loadAssumptions()
  return loaded.ok ? loaded.assumptions.filter((entry) => entry.module === module) : []
}

export const registeredParameters = (): ReadonlySet<string> => {
  const loaded = loadAssumptions()
  return new Set(loaded.ok ? loaded.assumptions.flatMap((entry) => entry.params) : [])
}
