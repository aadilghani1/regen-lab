import { describe, expect, test } from "bun:test"
import {
  describeProvenance,
  mergeProvenance,
  provenanceOf,
  provenanceRecordOf,
} from "../src/agents/provenance.ts"

const claudeResult = {
  text: "ok",
  providerMetadata: {
    claude: {
      model: "claude-agent-sdk",
      totalCostUsd: 0.0141028,
      usage: {
        totalCostUsd: 0.0141028,
        modelUsage: {
          "claude-opus-5-6": { inputTokens: 4395, outputTokens: 4, costUSD: 0.0139 },
          "claude-haiku-5-5": { inputTokens: 1208, outputTokens: 14, costUSD: 0.0001278 },
        },
      },
    },
  },
}

describe("agent provenance", () => {
  test("records the models that actually ran, not the SDK placeholder", () => {
    const provenance = provenanceOf(claudeResult)
    expect(provenance.models).toEqual(["claude-haiku-5-5", "claude-opus-5-6"])
    expect(provenance.models).not.toContain("claude-agent-sdk")
  })

  test("records the estimated cost", () => {
    expect(provenanceOf(claudeResult).estimatedCostUsd).toBeCloseTo(0.0141028, 6)
  })

  test.each([
    ["an empty object", {}],
    ["null", null],
    ["a bare string", "ok"],
    ["metadata without a claude key", { providerMetadata: { other: {} } }],
    ["a claude key without usage", { providerMetadata: { claude: {} } }],
  ])("degrades to an empty record for %s", (_label, value) => {
    const provenance = provenanceOf(value)
    expect(provenance.models).toEqual([])
    expect(provenance.estimatedCostUsd).toBeNull()
  })

  test("merging sums cost and keeps each distinct model once", () => {
    const merged = mergeProvenance([provenanceOf(claudeResult), provenanceOf(claudeResult)])
    expect(merged.models).toEqual(["claude-haiku-5-5", "claude-opus-5-6"])
    expect(merged.estimatedCostUsd).toBeCloseTo(0.0282056, 6)
  })

  test("merging nothing but unrecorded provenance stays unrecorded", () => {
    expect(mergeProvenance([provenanceOf({}), provenanceOf({})]).estimatedCostUsd).toBeNull()
  })

  test("says plainly when no model was recorded", () => {
    expect(describeProvenance(provenanceOf({}))).toBe("model not recorded")
  })

  test("names the models and the cost in one line", () => {
    const described = describeProvenance(provenanceOf(claudeResult))
    expect(described).toContain("claude-opus-5-6")
    expect(described).toContain("0.0141")
  })

  test("the record form is plain mutable data a schema accepts", () => {
    const record = provenanceRecordOf(provenanceOf(claudeResult))
    expect(Array.isArray(record.models)).toBe(true)
    expect(JSON.parse(JSON.stringify(record))).toEqual(record)
  })
})
