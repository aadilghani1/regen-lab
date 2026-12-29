import { describe, expect, test } from "bun:test"
import {
  brier,
  compareForecasts,
  evaluateFibula,
  fibulaStudy,
  freezeForecasts,
  parseFibula,
  sha256,
} from "../src/capabilities/fibula.ts"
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
