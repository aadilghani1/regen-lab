const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

const fromParts = (parts: readonly unknown[]): string =>
  parts
    .map((part) => (isRecord(part) && typeof part.text === "string" ? part.text : textOf(part)))
    .filter((part) => part !== "")
    .join("\n")

export const textOf = (value: unknown): string => {
  if (value === null || value === undefined) return ""
  if (typeof value === "string") return value
  if (typeof value === "number" || typeof value === "boolean") return String(value)
  if (Array.isArray(value)) return fromParts(value)
  if (!isRecord(value)) return ""
  if (typeof value.text === "string") return value.text
  if (Array.isArray(value.content)) return fromParts(value.content)
  if (typeof value.content === "string") return value.content
  if (Array.isArray(value.messages)) return fromParts(value.messages)
  if (isRecord(value.object) || Array.isArray(value.object)) return JSON.stringify(value.object)
  return JSON.stringify(value)
}

export const scoreOf = (passing: number, total: number): number =>
  total === 0 ? 1 : passing / total
