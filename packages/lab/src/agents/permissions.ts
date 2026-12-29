import type { CanUseTool, PermissionResult } from "@anthropic-ai/claude-agent-sdk"
import { regenToolNames } from "../tools/claude-tools.ts"

export const READ_ONLY_BUILT_INS = ["Read", "Grep", "Glob"] as const

export const DENIED_BUILT_INS = [
  "Write",
  "Edit",
  "NotebookEdit",
  "Bash",
  "Task",
  "WebFetch",
  "WebSearch",
] as const

export const permittedToolNames: readonly string[] = [...regenToolNames, ...READ_ONLY_BUILT_INS]

export const isPermittedTool = (toolName: string): boolean => permittedToolNames.includes(toolName)

export const denyUnlessPermitted: CanUseTool = async (toolName): Promise<PermissionResult> =>
  isPermittedTool(toolName)
    ? { behavior: "allow" }
    : {
        behavior: "deny",
        message: `${toolName} is not available to a research agent. The lab reads the repository and runs the engine through the regen tools, and it never writes. Article II.6 reserves the judgement on evidence for a human.`,
      }
