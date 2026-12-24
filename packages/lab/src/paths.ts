import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const PACKAGE_NAME = "regen-lab"

const REQUIRED_MARKERS = ["CONSTITUTION.md", "evidence/assumptions.toml", "packages/core"] as const

const isRepositoryRoot = (directory: string): boolean => {
  const manifest = join(directory, "package.json")
  if (!existsSync(manifest)) return false
  try {
    if (JSON.parse(readFileSync(manifest, "utf8")).name !== PACKAGE_NAME) return false
  } catch {
    return false
  }
  return REQUIRED_MARKERS.every((marker) => existsSync(join(directory, marker)))
}

const ancestorsOf = (start: string): readonly string[] => {
  const walk = (directory: string, seen: readonly string[]): readonly string[] => {
    const parent = dirname(directory)
    return parent === directory ? [...seen, directory] : walk(parent, [...seen, directory])
  }
  return walk(resolve(start), [])
}

const rootFrom = (start: string): string | undefined => ancestorsOf(start).find(isRepositoryRoot)

export const findRepositoryRoot = (sourceDirectory: string, workingDirectory: string): string => {
  const fromSource = rootFrom(sourceDirectory)
  if (fromSource !== undefined) return fromSource
  const fromWorkingDirectory = rootFrom(workingDirectory)
  if (fromWorkingDirectory !== undefined) return fromWorkingDirectory
  throw new Error(
    `cannot locate the ${PACKAGE_NAME} repository from ${sourceDirectory} or ${workingDirectory}: a root must hold package.json named ${PACKAGE_NAME} plus ${REQUIRED_MARKERS.join(", ")}`,
  )
}

export const repositoryRoot = findRepositoryRoot(
  dirname(fileURLToPath(import.meta.url)),
  process.cwd(),
)

export const pathOf = (relative: string): string => join(repositoryRoot, relative)

export const scenarioCatalogPath = pathOf("packages/scenarios/catalog")

export const ASSUMPTIONS_PATH = pathOf("evidence/assumptions.toml")
export const FINDINGS_PATH = pathOf("literature/findings.toml")
export const NOTES_DIRECTORY = pathOf("literature/notes")
export const FULL_TEXT_DIRECTORY = pathOf("literature/full-text")
export const RUNS_DIRECTORY = pathOf("runs")
export const LAB_STORAGE_PATH = pathOf(".lab/lab.db")
