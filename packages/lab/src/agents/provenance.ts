const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

export interface AgentProvenance {
  readonly models: readonly string[]
  readonly estimatedCostUsd: number | null
}

const claudeUsageOf = (result: unknown): Record<string, unknown> | null => {
  if (!isRecord(result)) return null
  const metadata = result.providerMetadata
  if (!isRecord(metadata)) return null
  const claude = metadata.claude
  if (!isRecord(claude)) return null
  return isRecord(claude.usage) ? claude.usage : null
}

export const provenanceOf = (result: unknown): AgentProvenance => {
  const usage = claudeUsageOf(result)
  const modelUsage = usage !== null && isRecord(usage.modelUsage) ? usage.modelUsage : null
  const cost = usage === null ? undefined : usage.totalCostUsd
  return {
    models: modelUsage === null ? [] : Object.keys(modelUsage).sort(),
    estimatedCostUsd: typeof cost === "number" ? cost : null,
  }
}

export const mergeProvenance = (entries: readonly AgentProvenance[]): AgentProvenance => ({
  models: [...new Set(entries.flatMap((entry) => entry.models))].sort(),
  estimatedCostUsd: entries.every((entry) => entry.estimatedCostUsd === null)
    ? null
    : entries.reduce((total, entry) => total + (entry.estimatedCostUsd ?? 0), 0),
})

export const describeProvenance = (provenance: AgentProvenance): string => {
  const models =
    provenance.models.length === 0 ? "model not recorded" : provenance.models.join(", ")
  const cost =
    provenance.estimatedCostUsd === null
      ? ""
      : `, estimated cost ${provenance.estimatedCostUsd.toFixed(4)} USD`
  return `${models}${cost}`
}

export const provenanceRecordOf = (
  provenance: AgentProvenance,
): { models: string[]; estimatedCostUsd: number | null } => ({
  models: [...provenance.models],
  estimatedCostUsd: provenance.estimatedCostUsd,
})
