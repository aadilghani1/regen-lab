import type { Mastra } from "@mastra/core"
import { DATASETS, type DatasetItem } from "./items.ts"

export interface SeedReport {
  readonly name: string
  readonly id: string
  readonly created: boolean
  readonly itemsAdded: number
  readonly itemsAlreadyPresent: number
}

const findByName = async (mastra: Mastra, name: string) => {
  const { datasets } = await mastra.datasets.list()
  return datasets.find((dataset) => dataset.name === name)
}

const externalIdOf = (item: {
  readonly metadata?: Record<string, unknown> | null | undefined
}): string => (typeof item.metadata?.externalId === "string" ? item.metadata.externalId : "")

export const seedDataset = async (
  mastra: Mastra,
  definition: {
    readonly name: string
    readonly description: string
    readonly items: readonly DatasetItem[]
  },
): Promise<SeedReport> => {
  const existing = await findByName(mastra, definition.name)
  const created = existing === undefined
  const dataset = created
    ? await mastra.datasets.create({
        name: definition.name,
        description: definition.description,
      })
    : await mastra.datasets.get({ id: existing.id })
  const listed = await dataset.listItems({ page: 0, perPage: 500 })
  const present = Array.isArray(listed) ? listed : listed.items
  const seen = new Set(present.map(externalIdOf))
  const missing = definition.items.filter((item) => !seen.has(item.externalId))
  if (missing.length > 0) {
    await dataset.addItems({
      items: missing.map((item) => ({
        input: item.input,
        groundTruth: item.groundTruth,
        metadata: { externalId: item.externalId },
      })),
    })
  }
  return {
    name: definition.name,
    id: dataset.id,
    created,
    itemsAdded: missing.length,
    itemsAlreadyPresent: definition.items.length - missing.length,
  }
}

export const seedAllDatasets = async (mastra: Mastra): Promise<readonly SeedReport[]> => {
  const reports: SeedReport[] = []
  for (const definition of DATASETS) {
    reports.push(
      await seedDataset(mastra, {
        name: definition.name,
        description: definition.description,
        items: definition.items(),
      }),
    )
  }
  return reports
}
