import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const PACKAGE_NAME = "regen-lab"

const isRepositoryRoot = (directory: string): boolean => {
  const manifest = join(directory, "package.json")
  if (!existsSync(manifest)) return false
  try {
    return JSON.parse(readFileSync(manifest, "utf8")).name === PACKAGE_NAME
  } catch {
    return false
  }
}

const ancestorsOf = (start: string): readonly string[] => {
  const walk = (directory: string, seen: readonly string[]): readonly string[] => {
    const parent = dirname(directory)
    return parent === directory ? [...seen, directory] : walk(parent, [...seen, directory])
  }
  return walk(resolve(start), [])
}

const findRepositoryRoot = (): string => {
  const candidates = [
    ...ancestorsOf(process.cwd()),
    ...ancestorsOf(dirname(fileURLToPath(import.meta.url))),
  ]
  const found = candidates.find(isRepositoryRoot)
  if (found === undefined) {
    throw new Error(
      `cannot locate the ${PACKAGE_NAME} repository root from ${process.cwd()}: run lab commands inside the repository`,
    )
  }
  return found
}

export const repositoryRoot = findRepositoryRoot()

export const pathOf = (relative: string): string => join(repositoryRoot, relative)

export const scenarioCatalogPath = pathOf("packages/scenarios/catalog")

export const ASSUMPTIONS_PATH = pathOf("evidence/assumptions.toml")
export const FINDINGS_PATH = pathOf("literature/findings.toml")
export const NOTES_DIRECTORY = pathOf("literature/notes")
export const FULL_TEXT_DIRECTORY = pathOf("literature/full-text")
export const RUNS_DIRECTORY = pathOf("runs")
export const LAB_STORAGE_PATH = pathOf(".lab/lab.db")
