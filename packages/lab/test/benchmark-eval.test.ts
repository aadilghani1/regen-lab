import { describe, expect, test } from "bun:test"
import { benchmarkEval } from "../src/evals/constitution.ts"

describe("Article III as a gate", () => {
  test("every benchmark passes its fidelity gate", async () => {
    const result = await benchmarkEval()
    expect(result.summary.totalItems).toBeGreaterThanOrEqual(5)
    expect(result.verdict).toBe("passed")
  }, 120_000)
})
