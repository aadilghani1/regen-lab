import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { parse } from "smol-toml"
import { z } from "zod"
import { pathOf } from "../paths.ts"

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex")

const counts = z
  .strictObject({
    gap: z.number().int().positive().max(100),
    limbs: z.number().int().positive(),
    bridged: z.number().int().nonnegative(),
  })
  .refine((row) => row.bridged <= row.limbs)

export type Counts = Readonly<z.infer<typeof counts>>

const source = z.object({
  id: z.literal("fibula"),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  license: z.literal("CC BY"),
  source_url: z.url(),
  accession: z.literal("10.1371/journal.pone.0130819.t003"),
})

export const parseFibula = (raw: string, checksum: string) => {
  if (sha256(raw) !== checksum) throw new Error("Fibula checksum mismatch")
  const rows = z.tuple([counts, counts, counts, counts]).parse(JSON.parse(raw))
  if (rows.map((row) => row.gap).join() !== "10,20,40,50")
    throw new Error("Unexpected fibula groups")
  return rows
}

export const fibulaStudy = () => {
  const registry = z
    .object({ dataset: z.array(z.object({ id: z.string() }).passthrough()) })
    .parse(parse(readFileSync(pathOf("data/registry.toml"), "utf8")))
  const entry = source.parse(registry.dataset.find((dataset) => dataset.id === "fibula"))
  const [low, first, second, high] = parseFibula(
    readFileSync(pathOf("data/fibula.json"), "utf8"),
    entry.sha256,
  )
  return { source: entry, training: [low, high] as const, withheld: [first, second] as const }
}

export const gaps = [15, 20, 25, 30, 35, 40, 45] as const
const probability = z.number().min(0).max(1)
const statement = z.string().trim().min(10).max(1000)
export const proposal = z
  .strictObject({
    hypothesis: statement,
    falsifier: statement,
    alternative: statement,
    probabilities: z.tuple([
      probability,
      probability,
      probability,
      probability,
      probability,
      probability,
      probability,
    ]),
  })
  .refine(
    ({ probabilities: p }) => p.every((value, index) => index === 0 || p[index - 1] >= value),
    "Expected nonincreasing bridging probabilities",
  )

export const pair = z
  .strictObject({ gradual: proposal, transition: proposal })
  .refine(
    ({ gradual, transition }) =>
      gradual.probabilities[1] - gradual.probabilities[5] <= 0.4 + 1e-10 &&
      transition.probabilities[1] - transition.probabilities[5] > 0.4 + 1e-10,
    "Forecasts must represent distinct hypotheses about the interior decline",
  )

type Pair = z.infer<typeof pair>
const rate = (row: Counts) => row.bridged / row.limbs
export const forecastGrid = (plans: Pair, [low, high]: readonly [Counts, Counts]) =>
  gaps.map((gap, index) => ({
    gap,
    gradual: plans.gradual.probabilities[index],
    transition: plans.transition.probabilities[index],
    pooled: (low.bridged + high.bridged) / (low.limbs + high.limbs),
    linear: rate(low) + ((rate(high) - rate(low)) * (gap - low.gap)) / (high.gap - low.gap),
  }))

export const freezeForecasts = (input: unknown) => {
  const plans = pair.parse(input)
  const { training, source } = fibulaStudy()
  const grid = forecastGrid(plans, training)
  const disagreement = (row: (typeof grid)[number]) => Math.abs(row.gradual - row.transition)
  const next = grid
    .filter((row) => row.gap !== 20 && row.gap !== 40)
    .reduce((a, b) => (disagreement(b) > disagreement(a) + 1e-10 ? b : a))
  return { plans, source, training, grid, next }
}

const models = ["gradual", "transition", "pooled", "linear"] as const
export const brier = ({ bridged, limbs }: Counts, p: number) =>
  (bridged * (1 - p) ** 2 + (limbs - bridged) * p ** 2) / limbs

export const bestOf = <T extends { readonly model: string; readonly loss: number }>(
  scores: readonly T[],
) => {
  const [first, second] = scores
  if (!first) throw new Error("No models to compare")
  return second && second.loss - first.loss < 1e-10 ? "tie" : first.model
}

export const compareForecasts = (
  grid: ReturnType<typeof forecastGrid>,
  rows: readonly Counts[],
) => {
  if (!rows.length) throw new Error("No measurements")
  const scores = models
    .map((model) => {
      const groups = rows.map((observed) => {
        const row = grid.find((entry) => entry.gap === observed.gap)
        if (!row) throw new Error("No frozen forecast for this gap")
        const predicted = row[model]
        return { ...observed, predicted, loss: brier(observed, predicted) }
      })
      const loss =
        groups.reduce((sum, g) => sum + g.loss * g.limbs, 0) /
        groups.reduce((sum, g) => sum + g.limbs, 0)
      return { model, groups, loss }
    })
    .toSorted((a, b) => a.loss - b.loss)
  return { scores, best: bestOf(scores) }
}

export const evaluateFibula = (input: unknown) => {
  const { grid, next } = freezeForecasts(input)
  const { withheld } = fibulaStudy()
  const observed = compareForecasts(grid, withheld)
  const sensitivity = withheld.flatMap((row) =>
    [-1, 1].flatMap((delta) => {
      const changed = counts.safeParse({ ...row, bridged: row.bridged + delta })
      if (!changed.success) return []
      const result = compareForecasts(
        grid,
        withheld.map((group) => (group.gap === row.gap ? changed.data : group)),
      )
      return [{ gap: row.gap, delta, best: result.best }]
    }),
  )
  return {
    observed,
    sensitivity,
    next,
    status: "retrospective",
    externalValidation: "unresolved",
    discovery: false,
  }
}

export const challengeForecasts = (input: unknown, observations: readonly Counts[]) => {
  const {
    grid,
    training: [low, high],
  } = freezeForecasts(input)
  const rows = z.array(counts).min(1).parse(observations)
  const comparison = compareForecasts(grid, rows)
  const nearest = rows.map((row) => {
    const distance = Math.abs(row.gap - low.gap) - Math.abs(row.gap - high.gap)
    const predicted =
      distance === 0 ? (rate(low) + rate(high)) / 2 : rate(distance < 0 ? low : high)
    return { ...row, predicted, loss: brier(row, predicted) }
  })
  const nearestLoss =
    nearest.reduce((sum, row) => sum + row.loss * row.limbs, 0) /
    nearest.reduce((sum, row) => sum + row.limbs, 0)
  return { comparison, nearest, nearestLoss, discovery: false }
}

const replicationSchema = z.strictObject({
  species: z.literal("Ambystoma mexicanum"),
  bone: z.literal("fibula"),
  endpoint: z.literal("spontaneous skeletal bridging including cartilage"),
  months: z.literal(3),
  gapUnit: z.literal("percent of original length"),
  doi: z
    .string()
    .regex(/^10\.\d{4,9}\/\S+$/i)
    .refine((doi) => !doi.toLowerCase().startsWith("10.1371/journal.pone.0130819")),
  locator: z.string().trim().min(2),
  independenceReview: z.string().trim().min(12),
  groups: z.array(counts).min(1),
})

export const replication = (raw: string, checksum: string, target: number) => {
  if (sha256(raw) !== checksum) throw new Error("Replication checksum mismatch")
  const study = replicationSchema.parse(JSON.parse(raw))
  const matches = study.groups.filter((group) => group.gap === target)
  if (matches.length !== 1) throw new Error("Expected exactly one group at the frozen gap")
  return { study, observed: matches[0] }
}

export const registeredReplication = (id: string, target: number) => {
  const safeId = z
    .string()
    .regex(/^fibula-[a-z0-9-]+$/)
    .parse(id)
  const registry = z
    .object({
      dataset: z.array(
        z.object({
          id: z.string(),
          source_url: z.url(),
          accession: z.string().min(1),
          license: z.string().min(1),
          sha256: z.string(),
        }),
      ),
    })
    .parse(parse(readFileSync(pathOf("data/registry.toml"), "utf8")))
  const entries = registry.dataset.filter((row) => row.id === safeId)
  if (entries.length !== 1) throw new Error("Expected one registered replication")
  const entry = entries[0]
  return {
    entry,
    ...replication(readFileSync(pathOf("data/" + safeId + ".json"), "utf8"), entry.sha256, target),
  }
}
