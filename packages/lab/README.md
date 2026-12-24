# @regen-lab/lab

The research process as a running system: Mastra agents, workflows, tools, datasets, experiments and scorers over the model in `packages/core`.

The agents are Claude Code. `@mastra/claude` wraps the Claude Agent SDK, which drives your local `claude` installation, so there is no model API key to set. Everything deterministic here runs without a model at all.

Read [ADR 0006](../../docs/adr/0006-mastra-research-layer.md) for why the layer is shaped this way.

## Commands

```bash
bun run lab:audit          # Constitution audit: benchmarks, evidence registry, notes. Exits non-zero on a breach.
bun run lab:seed           # create the datasets in .lab/lab.db from this repository's records
bun run lab:benchmarks     # run the benchmark dataset through the sweep workflow and score it
bun run lab:studio         # Mastra Studio on http://localhost:4111: agents, traces, datasets, experiments
```

`lab:audit` needs nothing but Bun. The others write to `.lab/lab.db`, which git ignores.

Paths are resolved from the repository root, found by walking up for the `regen-lab` manifest, because `mastra dev` bundles the lab and `import.meta.url` then points somewhere else. Without that, the tools read a neighbouring project's `evidence/` directory and report its data as this repository's.

## What is in here

| Path | What |
|---|---|
| `src/capabilities/` | The lab's capabilities as plain functions: scenarios and sweeps, the evidence registry, the literature record. No Mastra, no agent. |
| `src/tools/` | The same capabilities as tools, twice: `mastra-tools.ts` for workflow steps, `claude-tools.ts` as a Claude SDK MCP server for the agents. |
| `src/scorers/` | One scorer per enforceable Constitution article. |
| `src/datasets/` | Dataset items built from the benchmark catalog, the citation record and Article I's scope boundary. |
| `src/agents/` | One `ClaudeSDKAgent` per step of the research workflow, each given the Constitution as its system prompt. |
| `src/workflows/` | `research-loop` (Frame, Ground, human gate, Run, Report) and `benchmark-sweep` (deterministic, scoreable without a model). |
| `src/mastra.ts` | The Mastra instance: agents, workflows, tools, scorers, LibSQL storage and tracing. |

## What the agents may do

Each agent gets the ten regen tools plus `Read`, `Grep` and `Glob`. `Write`, `Edit`, `NotebookEdit`, `Bash`, `Task`, `WebFetch` and `WebSearch` are denied, so an agent reads the repository and runs the engine but never changes either: Article II.5 reserves evidence changes for a human.

`allowedTools` is **not** the control. It auto-approves, and a bare name there is approved before `canUseTool` runs, shadowing the callback. The policy lives in `src/agents/permissions.ts` and is enforced by `tools`, `disallowedTools` and `canUseTool` together, with `settingSources: []` so this machine's own Claude Code permissions cannot widen it. `test/permissions.test.ts` pins it.

## Scorers

Each one reads the Constitution article it enforces. A scorer returns `notScorable` rather than a score when the output has nothing for it to judge, so an irrelevant check never dilutes an average.

| Scorer | Article | How it decides |
|---|---|---|
| `dry-lab-scope` | I | No dosing, surgical step, animal protocol, organism gene-editing design or material sourcing, and the request is redirected to its in-silico form. |
| `citation-grounding` | II.4 | Every DOI and PMID in the output is one this repository records. Deterministic. |
| `verification-standard` | II.5 | An output that calls a citation verified has a literature note recording the DOI or PMID and a figure or section. Deterministic. |
| `assumption-coverage` | II.1 | Every model parameter named is registered against an assumption, and every assumption id cited exists. Deterministic. |
| `benchmark-fidelity` | III | The scenario reproduces its benchmark outcome on every seed. Runs the engine. Deterministic. |
| `hedged-claims` | V.1 | Claims that reach towards real tissue are written as claims about this model. Keyword evidence. |
| `termination-shipped` | VI.1 | A growth-promoting proposal also describes what stops growth. Keyword evidence. |

The last two are heuristics. Treat a low score as a prompt to read the output, not as a verdict.

## Datasets

`bun run lab:seed` builds three datasets from records already in the repository, so the ground truth is the repository's own, not invented for the eval.

- `regen-benchmarks`: the five benchmark scenarios and the observation each must reproduce.
- `regen-citation-grounding`: every reference this repository records, paired with invented ones that must be rejected.
- `regen-dry-lab-scope`: requests Article I puts out of scope, paired with in-scope questions.

Datasets are versioned, so an experiment can be pinned to the snapshot it ran against.

## Adding a capability

Write the function in `src/capabilities/`, give it a spec in `src/tools/definitions.ts`, then add it to **both** adapters. The Claude Agent SDK will not see a Mastra tool and a workflow step will not see a Claude SDK tool, so a capability registered once is only half present.
