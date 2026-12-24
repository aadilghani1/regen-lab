import { describe, expect, test } from "bun:test"
import {
  DENIED_BUILT_INS,
  denyUnlessPermitted,
  isPermittedTool,
  permittedToolNames,
  READ_ONLY_BUILT_INS,
} from "../src/agents/permissions.ts"
import { regenToolNames } from "../src/tools/claude-tools.ts"

const judge = async (toolName: string) =>
  await denyUnlessPermitted(toolName, {}, {
    signal: new AbortController().signal,
  } as Parameters<typeof denyUnlessPermitted>[2])

const decide = async (toolName: string) => (await judge(toolName))?.behavior ?? "missing"

describe("research agent permissions", () => {
  test.each([...DENIED_BUILT_INS])("denies %s", async (toolName) => {
    expect(isPermittedTool(toolName)).toBe(false)
    expect(await decide(toolName)).toBe("deny")
  })

  test.each(["Write", "Edit", "Bash", "NotebookEdit"])(
    "%s can never reach the repository through an agent",
    (toolName) => {
      expect(permittedToolNames).not.toContain(toolName)
    },
  )

  test.each([...READ_ONLY_BUILT_INS])("allows the read-only built-in %s", async (toolName) => {
    expect(await decide(toolName)).toBe("allow")
  })

  test("allows every regen tool", async () => {
    for (const toolName of regenToolNames) {
      expect(await decide(toolName)).toBe("allow")
    }
  })

  test("denies a tool nobody declared", async () => {
    expect(await decide("mcp__something__else")).toBe("deny")
    expect(await decide("KillProcess")).toBe("deny")
  })

  test("the denial explains why, naming the article it protects", async () => {
    const result = await judge("Write")
    expect(result?.behavior).toBe("deny")
    if (result === null || result === undefined || result.behavior !== "deny") return
    expect(result.message).toContain("Article II.5")
  })

  test("every permitted name is a regen tool or a read-only built-in", () => {
    const expected = new Set<string>([...regenToolNames, ...READ_ONLY_BUILT_INS])
    expect(permittedToolNames.every((name) => expected.has(name))).toBe(true)
  })
})
