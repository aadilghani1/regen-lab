import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { isDeepStrictEqual } from "node:util"
import { evaluateFibula, freezeForecasts, sha256 } from "../capabilities/fibula.ts"
import { RUNS_DIRECTORY, repositoryRoot } from "../paths.ts"
import { forecastRecord } from "../workflows/fibula.ts"

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repositoryRoot, encoding: "utf8" }).trim()
const encode = (value: unknown) => JSON.stringify(value, null, 2) + "\n"
const save = (dir: string, file: string, value: unknown) =>
  writeFileSync(join(dir, file), encode(value), { flag: "wx" })
const read = (dir: string, file: string) => JSON.parse(readFileSync(join(dir, file), "utf8"))

const archive = async () => {
  if (git("status", "--porcelain")) throw new Error("Commit the research configuration first")
  const commit = git("rev-parse", "HEAD")
  const { mastra } = await import("../mastra/index.ts")
  const run = await mastra.getWorkflow("fibulaWorkflow").createRun()
  const response = await run.start({ inputData: {} })
  if (response.status === "failed") throw response.error
  if (response.status !== "success") throw new Error(response.status)
  const history = forecastRecord.parse(response.result)
  const config = freezeForecasts({
    gradual: history.gradual.plan,
    transition: history.transition.plan,
  })
  if (git("rev-parse", "HEAD") !== commit || git("status", "--porcelain"))
    throw new Error("Research configuration changed during forecasting")
  const dir = join(RUNS_DIRECTORY, "fibula", run.runId)
  mkdirSync(join(RUNS_DIRECTORY, "fibula"), { recursive: true })
  mkdirSync(dir)
  save(dir, "history.json", history)
  save(dir, "config.json", config)
  save(dir, "manifest.json", {
    commit,
    runId: run.runId,
    frozenAt: new Date().toISOString(),
    configSha256: sha256(encode(config)),
    historySha256: sha256(encode(history)),
    seed: null,
    scoring: "Exact per-limb Brier loss from archived predictions",
  })
  const frozen = read(dir, "config.json")
  save(dir, "metrics.json", evaluateFibula(frozen.plans))
  return dir
}

const replay = (dir: string) => {
  const config = read(dir, "config.json")
  const manifest = read(dir, "manifest.json")
  const history = forecastRecord.parse(read(dir, "history.json"))
  if (
    sha256(encode(config)) !== manifest.configSha256 ||
    sha256(encode(history)) !== manifest.historySha256 ||
    !isDeepStrictEqual(
      config,
      freezeForecasts({ gradual: history.gradual.plan, transition: history.transition.plan }),
    )
  )
    throw new Error("Frozen prediction or study mismatch")
  const metrics = evaluateFibula(config.plans)
  if (!isDeepStrictEqual(metrics, read(dir, "metrics.json")))
    throw new Error("Archived scores differ from replay")
  console.log(dir, manifest.commit, encode(metrics))
}

const args = process.argv.slice(2)
if (args.length === 0) replay(await archive())
else if (args.length === 2 && args[0] === "--replay") replay(args[1])
else throw new Error("Usage: bun run lab:bone [--replay folder]")
process.exit(0)
