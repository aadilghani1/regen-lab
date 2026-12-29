import { describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { ASSUMPTIONS_PATH, findRepositoryRoot, repositoryRoot } from "../src/paths.ts"

const decoyRoot = (markers: { readonly constitution: boolean; readonly evidence: boolean }) => {
  const root = join(mkdtempSync(join(tmpdir(), "regen-decoy-")), "regen-lab")
  mkdirSync(join(root, "evidence"), { recursive: true })
  mkdirSync(join(root, "packages", "core"), { recursive: true })
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "regen-lab" }))
  if (markers.constitution) writeFileSync(join(root, "CONSTITUTION.md"), "# Constitution\n")
  if (markers.evidence) writeFileSync(join(root, "evidence", "assumptions.toml"), "")
  return root
}

describe("repository root", () => {
  test("resolves to this repository, which holds the Constitution it enforces", () => {
    expect(repositoryRoot.endsWith("regen-lab")).toBe(true)
    expect(existsSync(join(repositoryRoot, "CONSTITUTION.md"))).toBe(true)
    expect(existsSync(ASSUMPTIONS_PATH)).toBe(true)
    expect(ASSUMPTIONS_PATH.startsWith(repositoryRoot)).toBe(true)
  })

  test("a decoy repository in the working directory cannot displace the real one", () => {
    const decoy = decoyRoot({ constitution: true, evidence: true })
    expect(findRepositoryRoot(repositoryRoot, decoy)).toBe(repositoryRoot)
  })

  test("the working directory is used only when the source is not inside a repository", () => {
    const decoy = decoyRoot({ constitution: true, evidence: true })
    expect(findRepositoryRoot(tmpdir(), decoy)).toBe(decoy)
  })

  test.each([
    ["no Constitution", { constitution: false, evidence: true }],
    ["no evidence registry", { constitution: false, evidence: false }],
  ])("a directory with the right name but %s is not a root", (_label, markers) => {
    const incomplete = decoyRoot(markers)
    expect(() => findRepositoryRoot(incomplete, incomplete)).toThrow()
  })

  test("failing to find a root says so rather than guessing", () => {
    expect(() => findRepositoryRoot(tmpdir(), tmpdir())).toThrow(/cannot locate the regen-lab/)
  })
})
