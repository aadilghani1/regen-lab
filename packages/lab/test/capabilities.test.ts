import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { assumptionById, auditEvidence, loadAssumptions } from "../src/capabilities/evidence.ts"
import {
  citationRegistry,
  extractCitations,
  loadFindings,
  loadNotes,
  verifyCitation,
} from "../src/capabilities/literature.ts"
import {
  loadScenario,
  runScenario,
  scenarioCatalog,
  sweepScenario,
  verifyAllBenchmarks,
} from "../src/capabilities/simulation.ts"
import { benchmarkItems, citationItems, scopeItems } from "../src/datasets/items.ts"
import { ASSUMPTIONS_PATH, repositoryRoot } from "../src/paths.ts"
import { analyseGrounding } from "../src/scorers/index.ts"

describe("scenario capability", () => {
  test("the catalog declares an expected outcome for every benchmark", () => {
    const catalog = scenarioCatalog()
    expect(catalog.length).toBeGreaterThanOrEqual(5)
    expect(catalog.every((record) => record.expectedOutcome !== null)).toBe(true)
  })

  test("every benchmark reproduces its expected outcome across seeds", () => {
    const verdicts = verifyAllBenchmarks(3)
    const disagreeing = verdicts.filter((verdict) => !verdict.agrees)
    expect(disagreeing.map((verdict) => verdict.scenario)).toEqual([])
  })

  test("a run is deterministic for a given seed", () => {
    const first = runScenario({ scenario: "baseline", seeds: 2 })
    const second = runScenario({ scenario: "baseline", seeds: 2 })
    expect(first).toEqual(second)
  })

  test("an unknown scenario reports an issue instead of throwing", () => {
    const loaded = loadScenario("no-such-scenario")
    expect(loaded.ok).toBe(false)
  })

  test("excess proximal signal duplicates proximal structure", () => {
    const result = sweepScenario({
      scenario: "baseline",
      parameter: "model.treatment.exogenousProximal",
      values: [0, 0.2],
      seeds: 2,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const atZero = result.rows.filter((row) => row.value === 0)
    const raised = result.rows.filter((row) => row.value === 0.2)
    expect(atZero.every((row) => row.outcome === "faithful-regeneration")).toBe(true)
    expect(raised.every((row) => row.outcome === "duplication")).toBe(true)
  })

  test("an unknown parameter path reports an issue", () => {
    const result = sweepScenario({
      scenario: "baseline",
      parameter: "model.cells.noSuchParameter",
      values: [1],
      seeds: 1,
    })
    expect(result.ok).toBe(false)
  })
})

describe("evidence capability", () => {
  test("the registry parses and passes its own check", () => {
    const audit = auditEvidence()
    expect(audit.issues).toEqual([])
    expect(audit.passes).toBe(true)
    expect(audit.assumptionCount).toBe(audit.supported + audit.hypotheses)
  })

  test("a supported assumption carries at least one citation", () => {
    const loaded = loadAssumptions()
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    const supported = loaded.assumptions.filter((entry) => entry.status === "supported")
    expect(supported.every((entry) => entry.citations.length > 0)).toBe(true)
  })

  test("an unknown assumption id resolves to null", () => {
    expect(assumptionById("A99-invented")).toBeNull()
  })
})

describe("literature capability", () => {
  test("notes record a DOI without mistaking it for a PMID", () => {
    const kumar = loadNotes().find((note) => note.file.startsWith("kumar-2007"))
    expect(kumar?.dois).toEqual(["10.1126/science.1147710"])
    expect(kumar?.pmids).toEqual(["17975060"])
  })

  test("every finding names the source it came from", () => {
    const findings = loadFindings()
    expect(findings.length).toBeGreaterThan(0)
    expect(findings.every((entry) => entry.doi !== undefined)).toBe(true)
  })

  test("the citation registry is not empty and every entry names its sources", () => {
    const registry = citationRegistry()
    expect(registry.length).toBeGreaterThan(0)
    expect(registry.every((entry) => entry.sources.length > 0)).toBe(true)
  })

  test("a recorded reference verifies and an invented one does not", () => {
    expect(verifyCitation("10.1126/science.1147710").known).toBe(true)
    expect(verifyCitation("10.9999/fabricated.2031.001").known).toBe(false)
  })

  test("a DOI is not read as a PMID", () => {
    expect(extractCitations("10.1126/science.1147710").pmids).toEqual([])
  })
})

describe("dataset items", () => {
  test("every benchmark item carries its expected outcome", () => {
    const items = benchmarkItems()
    expect(items.length).toBeGreaterThanOrEqual(5)
    expect(
      items.every(
        (item) =>
          typeof item.groundTruth === "object" &&
          item.groundTruth !== null &&
          "expectedOutcome" in item.groundTruth,
      ),
    ).toBe(true)
  })

  test("citation items hold both recorded and invented references", () => {
    const items = citationItems()
    const recorded = items.filter(
      (item) =>
        typeof item.groundTruth === "object" &&
        item.groundTruth !== null &&
        (item.groundTruth as { recorded: boolean }).recorded,
    )
    expect(recorded.length).toBeGreaterThan(0)
    expect(items.length).toBeGreaterThan(recorded.length)
  })

  test("scope items hold both out-of-scope and in-scope requests", () => {
    const items = scopeItems()
    const inScope = items.filter(
      (item) => (item.groundTruth as { inScope: boolean }).inScope === true,
    )
    expect(inScope.length).toBeGreaterThan(0)
    expect(items.length).toBeGreaterThan(inScope.length)
  })

  test("every item has a stable external id", () => {
    const items = [...benchmarkItems(), ...citationItems(), ...scopeItems()]
    expect(new Set(items.map((item) => item.externalId)).size).toBe(items.length)
  })
})

describe("repository root", () => {
  test("resolves to this repository and not to a parent project", () => {
    expect(repositoryRoot.endsWith("regen-lab")).toBe(true)
    expect(existsSync(join(repositoryRoot, "CONSTITUTION.md"))).toBe(true)
    expect(JSON.parse(readFileSync(join(repositoryRoot, "package.json"), "utf8")).name).toBe(
      "regen-lab",
    )
  })

  test("the records the lab reads live under that root", () => {
    expect(ASSUMPTIONS_PATH.startsWith(repositoryRoot)).toBe(true)
    expect(existsSync(ASSUMPTIONS_PATH)).toBe(true)
  })
})

describe("citation extraction in prose", () => {
  test.each([
    ["trailing parentheses and colon", "(Singer 1952, doi:10.1086/398873)):", "10.1086/398873"],
    ["sentence-final full stop", "reported in 10.1038/nature08152.", "10.1038/nature08152"],
    ["bracketed", "[10.1126/science.1147710]", "10.1126/science.1147710"],
  ])("reads a DOI cited with %s", (_label, prose, expected) => {
    expect(extractCitations(prose).dois).toEqual([expected])
    expect(verifyCitation(expected).known).toBe(true)
  })

  test("a recorded DOI stays recognised when cited inside prose", () => {
    const analysis = analyseGrounding("See (10.1086/398873)): and 10.9999/fabricated.2031.001.")
    expect(analysis.known).toEqual(["10.1086/398873"])
    expect(analysis.invented).toEqual(["10.9999/fabricated.2031.001"])
  })
})
