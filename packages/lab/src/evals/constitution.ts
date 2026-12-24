import { runEvals } from "@mastra/core/evals"
import { benchmarkItems } from "../datasets/items.ts"
import { mastra } from "../mastra/index.ts"
import { benchmarkFidelityScorer } from "../scorers/benchmark-fidelity.ts"

export const benchmarkEval = async () =>
  runEvals({
    target: mastra.getWorkflowById("benchmark-sweep"),
    data: benchmarkItems().map((item) => ({
      input: item.input,
      groundTruth: item.groundTruth,
    })),
    gates: [benchmarkFidelityScorer],
    scorers: [],
    concurrency: 3,
  })
