import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { mastra } from "../mastra/index.ts"
import { pathOf, repositoryRoot } from "../paths.ts"
import { forecasts } from "../workflows/remodeling.ts"

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repositoryRoot, encoding: "utf8" }).trim()
if (git("status", "--porcelain")) throw new Error("Commit the plan before forecasting")
const commit = git("rev-parse", "HEAD")
const run = await mastra.getWorkflow("remodelingWorkflow").createRun()
const response = await run.start({ inputData: {} })
if (response.status === "failed") throw response.error
if (response.status !== "success") throw new Error(response.status)
const history = forecasts.parse(response.result)
if (git("status", "--porcelain") || git("rev-parse", "HEAD") !== commit)
  throw new Error("Plan changed")
const dir = pathOf("runs/remodeling/" + run.runId)
mkdirSync(dir, { recursive: true })
writeFileSync(
  dir + "/history.json",
  JSON.stringify({ commit, runId: run.runId, time: new Date().toISOString(), history }, null, 2) +
    "\n",
  { flag: "wx" },
)
console.log(dir)
process.exit(0)
