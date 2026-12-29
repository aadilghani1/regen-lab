import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { repositoryRoot } from "../src/paths.ts"

const sources = ["packages/lab/src/scripts/audit.ts", "packages/lab/src/agents/research-agents.ts"]
const text = sources.map((file) => readFileSync(join(repositoryRoot, file), "utf8")).join("\n")

describe("audit wording", () => {
  test("never reports its own result as a merge verdict", () => {
    expect(text).not.toContain("blocks a merge")
    expect(text).not.toContain("block a merge")
  })

  test("says a passing audit is not a review", () => {
    const audit = readFileSync(join(repositoryRoot, sources[0]), "utf8")
    expect(audit).toContain("no automated check failed")
    expect(audit).toContain("this is not a review")
    expect(audit).toContain("Article II.5")
  })

  test("still exits non-zero when a check fails", () => {
    const audit = readFileSync(join(repositoryRoot, sources[0]), "utf8")
    expect(audit).toContain("process.exit(blocking === 0 ? 0 : 1)")
  })
})
