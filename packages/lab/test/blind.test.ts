import { describe, expect, test } from "bun:test"
import { blindOptions } from "../src/agents/blind.ts"

const options: Record<string, unknown> = blindOptions()

describe("a blinded forecaster cannot look the answer up", () => {
  test("every built-in tool is switched off", () => {
    expect(options.tools).toEqual([])
  })

  test("allowedTools is never set, because it approves rather than restricts", () => {
    expect(options).not.toHaveProperty("allowedTools")
  })

  test("no MCP server is attached and stray configuration is refused", () => {
    expect(options).not.toHaveProperty("mcpServers")
    expect(options.strictMcpConfig).toBe(true)
  })

  test("the machine's own Claude Code settings cannot widen the agent", () => {
    expect(options.settingSources).toEqual([])
  })

  test("the gate of last resort denies every tool it is asked about", async () => {
    const canUseTool = options.canUseTool as (name: string) => Promise<{ behavior: string }>
    for (const name of ["Read", "Grep", "Glob", "WebSearch", "WebFetch", "Bash", "Write", "Task"]) {
      expect((await canUseTool(name)).behavior).toBe("deny")
    }
  })

  test("the prompt forbids external sources and discovery claims", () => {
    const prompt = (options.systemPrompt as { prompt: string }).prompt
    expect(prompt).toContain("No external sources")
    expect(prompt).toContain("never a discovery claim")
  })

  test("no session is kept, so one forecast cannot read another", () => {
    expect(options.persistSession).toBe(false)
  })
})
