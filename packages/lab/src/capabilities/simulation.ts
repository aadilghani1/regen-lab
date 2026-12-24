import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { Outcome, Summary } from "@regen-lab/core"
import { runExperiment, seedsFrom, sweep } from "@regen-lab/research"
import { parseScenarioToml, type Scenario, withOverride, withSeed } from "@regen-lab/scenarios"
import { scenarioCatalogPath } from "../paths.ts"

export interface ScenarioRecord {
  readonly name: string
  readonly summary: string
  readonly expectedOutcome: Outcome | null
  readonly observation: string | null
  readonly assumptions: readonly string[]
}

export type Loaded =
  | { readonly ok: true; readonly scenario: Scenario }
  | { readonly ok: false; readonly issues: readonly string[] }

export const scenarioNames = (): readonly string[] =>
  readdirSync(scenarioCatalogPath)
    .filter((file) => file.endsWith(".toml"))
    .map((file) => file.replace(/\.toml$/, ""))
    .sort()

export const loadScenario = (name: string): Loaded => {
  if (!scenarioNames().includes(name)) {
    return { ok: false, issues: [`unknown scenario: ${name}`] }
  }
  return parseScenarioToml(readFileSync(join(scenarioCatalogPath, `${name}.toml`), "utf8"))
}

export const describeScenario = (scenario: Scenario): ScenarioRecord => ({
  name: scenario.name,
  summary: scenario.summary,
  expectedOutcome: scenario.benchmark?.expectedOutcome ?? null,
  observation: scenario.benchmark?.observation ?? null,
  assumptions: scenario.benchmark?.assumptions ?? [],
})

export const scenarioCatalog = (): readonly ScenarioRecord[] =>
  scenarioNames().flatMap((name) => {
    const loaded = loadScenario(name)
    return loaded.ok ? [describeScenario(loaded.scenario)] : []
  })

const applyOverrides = (scenario: Scenario, overrides: Readonly<Record<string, unknown>>): Loaded =>
  Object.entries(overrides).reduce<Loaded>(
    (current, [path, value]) =>
      current.ok ? withOverride(current.scenario, path, value) : current,
    { ok: true, scenario },
  )

export interface SeedSummary {
  readonly seed: number
  readonly summary: Summary
}

export type RunOutcome =
  | { readonly ok: true; readonly scenario: string; readonly runs: readonly SeedSummary[] }
  | { readonly ok: false; readonly issues: readonly string[] }

export interface RunRequest {
  readonly scenario: string
  readonly overrides?: Readonly<Record<string, unknown>>
  readonly seeds?: number
}

export const runScenario = ({ scenario, overrides = {}, seeds = 1 }: RunRequest): RunOutcome => {
  const loaded = loadScenario(scenario)
  if (!loaded.ok) return loaded
  const overridden = applyOverrides(loaded.scenario, overrides)
  if (!overridden.ok) return overridden
  const base = overridden.scenario
  return {
    ok: true,
    scenario: base.name,
    runs: seedsFrom(base.model.run.seed, seeds).map((seed) => ({
      seed,
      summary: runExperiment(withSeed(base, seed)).summary,
    })),
  }
}

export interface SweepRequest {
  readonly scenario: string
  readonly parameter: string
  readonly values: readonly unknown[]
  readonly seeds?: number
}

export interface SweepRow {
  readonly value: unknown
  readonly seed: number
  readonly outcome: Outcome
  readonly regrowthRatio: number
  readonly positionalError: number
  readonly terminatedAtStep: number | null
}

export type SweepOutcome =
  | { readonly ok: true; readonly scenario: string; readonly rows: readonly SweepRow[] }
  | { readonly ok: false; readonly issues: readonly string[] }

export const sweepScenario = ({
  scenario,
  parameter,
  values,
  seeds = 3,
}: SweepRequest): SweepOutcome => {
  const loaded = loadScenario(scenario)
  if (!loaded.ok) return loaded
  const base = loaded.scenario
  const result = sweep(base, parameter, values, seedsFrom(base.model.run.seed, seeds))
  return result.ok
    ? {
        ok: true,
        scenario: base.name,
        rows: result.points.map((point) => ({
          value: point.value,
          seed: point.seed,
          outcome: point.summary.outcome,
          regrowthRatio: point.summary.regrowthRatio,
          positionalError: point.summary.positionalError,
          terminatedAtStep: point.summary.terminatedAtStep,
        })),
      }
    : { ok: false, issues: result.issues }
}

export interface BenchmarkVerdict {
  readonly scenario: string
  readonly expected: Outcome | null
  readonly observed: readonly Outcome[]
  readonly agrees: boolean
  readonly seeds: number
}

export const verifyBenchmark = (name: string, seeds = 3): BenchmarkVerdict | null => {
  const loaded = loadScenario(name)
  if (!loaded.ok) return null
  const expected = loaded.scenario.benchmark?.expectedOutcome ?? null
  const run = runScenario({ scenario: name, seeds })
  if (!run.ok) return null
  const observed = run.runs.map((entry) => entry.summary.outcome)
  return {
    scenario: name,
    expected,
    observed,
    agrees: expected !== null && observed.every((outcome) => outcome === expected),
    seeds,
  }
}

export const verifyAllBenchmarks = (seeds = 3): readonly BenchmarkVerdict[] =>
  scenarioCatalog().flatMap((record) => {
    const verdict = verifyBenchmark(record.name, seeds)
    return verdict === null ? [] : [verdict]
  })
