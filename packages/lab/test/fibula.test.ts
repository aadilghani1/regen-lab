import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import {
  bestOf,
  brier,
  challengeForecasts,
  compareForecasts,
  evaluateFibula,
  fibulaStudy,
  freezeForecasts,
  parseFibula,
  replication,
  sha256,
} from "../src/capabilities/fibula.ts"
import { pathOf } from "../src/paths.ts"
import { regenToolNames } from "../src/tools/claude-tools.ts"
import { regenLabTools } from "../src/tools/mastra-tools.ts"
import { forecastPrompt } from "../src/workflows/fibula.ts"
import { meetsConstitution, scoreAgainstConstitution } from "../src/workflows/research-loop.ts"

const fixture = (probabilities: number[]) => ({
  hypothesis: "Fixture hypothesis",
  falsifier: "Fixture refutation",
  alternative: "Fixture alternative",
  probabilities,
})
const plans = {
  gradual: fixture([0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]),
  transition: fixture([0.8, 0.8, 0.8, 0.7, 0, 0, 0]),
}

describe("axolotl skeletal bridging", () => {
  test("preserves Chen Table 3 denominators and excludes the earlier fracture row", () => {
    expect(fibulaStudy().withheld).toEqual([
      { gap: 20, bridged: 7, limbs: 8 },
      { gap: 40, bridged: 0, limbs: 8 },
    ])
    for (const name of ["gradual", "transition"] as const) {
      const prompt = forecastPrompt(name)
      expect(prompt).not.toContain('"bridged":7')
      expect(prompt).not.toContain('"limbs":8')
      expect(prompt).toContain('"gap":50')
    }
  })
  test("rejects corruption, impossible counts and duplicated groups", () => {
    expect(() => parseFibula("[]", "wrong")).toThrow("checksum")
    for (const bridged of [0, 11]) {
      const raw = JSON.stringify(Array(4).fill({ gap: 10, bridged, limbs: 10 }))
      expect(() => parseFibula(raw, sha256(raw))).toThrow()
    }
  })
  test("keeps all rival losses and does not award discovery", () => {
    const result = evaluateFibula(plans)
    expect(result.observed.best).toBe("transition")
    expect(result.observed.scores).toHaveLength(4)
    expect(result.observed.scores[0].loss).toBeCloseTo((7 * 0.04 + 0.64) / 16)
    expect(result.sensitivity).toHaveLength(3)
    expect(result.discovery).toBe(false)
    expect(result.externalValidation).toBe("unresolved")
    expect(result.next.gap).toBe(25)
    expect(result.observed.scores.find((row) => row.model === "linear")?.loss).toBeCloseTo(
      result.observed.scores.find((row) => row.model === "gradual")?.loss ?? -1,
    )
  })
  test("uses individual outcomes and preserves ties and failed hypotheses", () => {
    expect(brier({ gap: 20, limbs: 8, bridged: 7 }, 0.5)).toBe(0.25)
    const result = evaluateFibula({ ...plans, transition: fixture([1, 1, 1, 0.8, 0.59, 0.59, 0]) })
    expect(result.observed.best).toBe("tie")
    expect(() => compareForecasts(freezeForecasts(plans).grid, [])).toThrow()
  })
  test("decides the winner without assuming a runner-up exists", () => {
    expect(bestOf([{ model: "only", loss: 0.3 }])).toBe("only")
    expect(() => bestOf([])).toThrow("No models")
    expect(
      bestOf([
        { model: "a", loss: 0.1 },
        { model: "b", loss: 0.4 },
      ]),
    ).toBe("a")
    expect(
      bestOf([
        { model: "a", loss: 0.1 },
        { model: "b", loss: 0.1 },
      ]),
    ).toBe("tie")
    expect(
      bestOf([
        { model: "a", loss: 0.1 },
        { model: "b", loss: 0.1 + 1e-11 },
      ]),
    ).toBe("tie")
    expect(
      bestOf([
        { model: "a", loss: 0.1 },
        { model: "b", loss: 0.1 + 1e-9 },
      ]),
    ).toBe("a")
  })
  test("rejects invalid probabilities and indistinguishable competitors", () => {
    for (const transition of [
      plans.gradual,
      fixture([1.2, 0.9, 0.8, 0.5, 0.1, 0, 0]),
      fixture([0.8, 0.9, 0.6, 0.5, 0.4, 0.1, 0]),
      fixture([1, 0]),
    ]) {
      expect(() => freezeForecasts({ ...plans, transition })).toThrow()
    }
  })
  test("both lab adapters expose the same analysis", () => {
    expect(regenToolNames).toContain("mcp__regen__compare_fibula")
    expect(regenLabTools.compare_fibula.id).toBe("compare_fibula")
  })
  test("unsupported skeletal claims cannot pass the general report gate", async () => {
    expect(
      meetsConstitution(
        await scoreAgainstConstitution("Predict shape", "In this model, the shape was correct."),
      ),
    ).toBe(false)
    expect(meetsConstitution([])).toBe(false)
  })
})

test("the nearest control uses the training groups and averages equal distances", () => {
  const challenge = challengeForecasts(plans, fibulaStudy().withheld)
  expect(challenge.nearestLoss).toBeCloseTo(0.0575)
  expect(challengeForecasts(plans, [{ gap: 30, bridged: 2, limbs: 3 }]).nearest[0].predicted).toBe(
    0.4,
  )
})

test("external comparisons require the frozen endpoint and a separate source", () => {
  const group = { gap: 35, bridged: 2, limbs: 6 }
  const load = (changes: Record<string, unknown>) => {
    const raw = JSON.stringify({
      species: "Ambystoma mexicanum",
      bone: "fibula",
      months: 3,
      endpoint: "spontaneous skeletal bridging including cartilage",
      gapUnit: "percent of original length",
      doi: "10.9999/test-fixture",
      locator: "fixture",
      independenceReview: "synthetic test only",
      groups: [group],
      ...changes,
    })
    return replication(raw, sha256(raw), 35)
  }
  expect(load({}).observed).toEqual(group)
  for (const change of [
    { species: "mouse" },
    { bone: "femur" },
    { months: 2 },
    { doi: "10.1371/journal.pone.0130819" },
    { groups: [group, group] },
    { groups: [{ ...group, gap: 20 }] },
  ]) {
    expect(() => load(change)).toThrow()
  }
})

test("the published forecast and post hoc comparison replay without a model", () => {
  const read = (file: string) =>
    JSON.parse(readFileSync(pathOf("docs/experiments/fibula/" + file + ".json"), "utf8"))
  const config = read("forecast/config")
  expect(freezeForecasts(config.plans)).toEqual(config)
  expect(evaluateFibula(config.plans)).toEqual(read("forecast/metrics"))
  expect(challengeForecasts(config.plans, fibulaStudy().withheld)).toEqual(
    read("challenge/metrics"),
  )
})
