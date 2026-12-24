import { seedAllDatasets } from "../datasets/seed.ts"
import { mastra } from "../mastra/index.ts"

const reports = await seedAllDatasets(mastra)

for (const report of reports) {
  console.log(
    `${report.name}  ${report.created ? "created" : "existing"}  id=${report.id}  added=${report.itemsAdded}  present=${report.itemsAlreadyPresent}`,
  )
}

process.exit(0)
