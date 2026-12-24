import { mastra } from "../mastra/index.ts"

const { datasets } = await mastra.datasets.list()
const found = datasets.find((entry) => entry.name === "regen-benchmarks")

if (found === undefined) {
  console.error("seed the datasets first: bun run lab:seed")
  process.exit(1)
}

const dataset = await mastra.datasets.get({ id: found.id })

const summary = await dataset.startExperiment({
  name: `benchmarks-${new Date().toISOString().slice(0, 19)}`,
  targetType: "workflow",
  targetId: "benchmarkSweepWorkflow",
  scorers: ["benchmark-fidelity"],
})

console.log(
  `status=${summary.status} succeeded=${summary.succeededCount} failed=${summary.failedCount}`,
)

for (const result of summary.results ?? []) {
  const scores = (result.scores ?? []).map((score) => `${score.scorerId}=${score.score}`).join(" ")
  console.log(`  ${JSON.stringify(result.input)} -> ${scores}`)
}

process.exit(0)
