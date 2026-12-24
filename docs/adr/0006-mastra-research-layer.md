# Mastra for the research process, deterministic TypeScript for the science

`packages/lab` runs the research process on [Mastra](https://mastra.ai): the workflow from `AGENTS.md` is a Mastra workflow, each of its steps is an agent, every lab capability is a tool, and the Constitution is a set of scorers run over datasets built from this repository's own records. The simulation stays where it is. Agents call the engine through tools and never reimplement it, because Article IV requires a result to be reproducible from a seed, a configuration and a commit, and a model that answers from a language model is none of those things.

The agents are `ClaudeSDKAgent` instances from `@mastra/claude`, so the agent loop is Claude Code's own, running against the local `claude` installation. No model API key is needed and nothing in the lab leaves the machine except literature search. The cost is that the Claude Agent SDK owns the loop: it does not accept tools built with Mastra's `createTool()`, so every capability in `src/capabilities/` is written once as a plain function and adapted twice, in `src/tools/mastra-tools.ts` for workflow steps and in `src/tools/claude-tools.ts` as a Claude SDK MCP server. A capability added to only one adapter is invisible to half the lab.

Scorers are deterministic wherever the Constitution is checkable, which is further than expected: whether a benchmark still reproduces its outcome, whether a DOI is one this repository records, whether a note records the figure or section that Article II.5 demands before a citation may be called verified, whether a parameter is registered against an assumption, whether a growth-promoting proposal ships a termination path. These need no model, so they run in `bun test` and in CI, and they cannot drift with a prompt. The heuristics among them, termination and hedging in particular, are keyword evidence: a low score is a reason to look, not a verdict.

## The agents cannot write

A research agent gets the ten regen tools plus `Read`, `Grep` and `Glob`, and nothing else. `Write`, `Edit`, `NotebookEdit`, `Bash`, `Task`, `WebFetch` and `WebSearch` are denied, so an agent can read this repository and run the engine but can never change either. Article II.5 reserves evidence changes for a human, and an agent that can edit `evidence/assumptions.toml` makes that rule advisory.

Getting this right took three mechanisms, because the obvious one does nothing. `allowedTools` does not restrict a tool set: it auto-approves, and a bare name there is approved *before* `canUseTool` is consulted, which silently shadows the callback. The first version of this package listed its tools in `allowedTools` and believed it had a read-only agent; the agent happily wrote a file to prove otherwise. What actually holds is `tools`, which declares the built-in set, `disallowedTools`, and `canUseTool` as the gate of last resort, with `settingSources: []` so the machine's own Claude Code permissions cannot widen any of it. `packages/lab/test/permissions.test.ts` pins the policy.

## Considered options

Rewriting the engine or the research services onto Mastra was rejected. `packages/research` already has typed errors and swappable services under Effect (ADR 0004), and moving file and run storage onto an agent framework would buy nothing and put Article IV at risk. Mastra sits above those services.

A hosted model behind an API key was rejected for the default path, because an unpinned judge makes an eval unreproducible and the lab had no key. A judge model can still be configured per scorer where a question genuinely needs one.

Storage is LibSQL in `.lab/lab.db`, ignored by git. Datasets, experiment results, scores and traces are local working state and are rebuilt by `bun run lab:seed`. A result that matters still belongs in a tracked run folder under `runs/`.
