# Mastra for the research process, deterministic TypeScript for the science

`packages/lab` runs the research process on [Mastra](https://mastra.ai): the workflow from `AGENTS.md` is a Mastra workflow, each of its steps is an agent, every lab capability is a tool, and the Constitution is a set of scorers run over datasets built from this repository's own records. The simulation stays where it is. Agents call the engine through tools and never reimplement it, because Article IV requires a result to be reproducible from a seed, a configuration and a commit, and a model that answers from a language model is none of those things.

The agents are `ClaudeSDKAgent` instances from `@mastra/claude`, so the agent loop is Claude Code's own, running against the local `claude` installation. No model API key is needed and nothing in the lab leaves the machine except literature search. The cost is that the Claude Agent SDK owns the loop: it does not accept tools built with Mastra's `createTool()`, so every capability in `src/capabilities/` is written once as a plain function and adapted twice, in `src/tools/mastra-tools.ts` for workflow steps and in `src/tools/claude-tools.ts` as a Claude SDK MCP server. A capability added to only one adapter is invisible to half the lab.

Scorers are deterministic wherever the Constitution is checkable, which is further than expected: whether a benchmark still reproduces its outcome, whether a DOI is one this repository records, whether a note records the figure or section that Article II.5 demands before a citation may be called verified, whether a parameter is registered against an assumption, whether a growth-promoting proposal ships a termination path. These need no model, so they run in `bun test` and in CI, and they cannot drift with a prompt. The heuristics among them, termination and hedging in particular, are keyword evidence: a low score is a reason to look, not a verdict.

## Considered options

Rewriting the engine or the research services onto Mastra was rejected. `packages/research` already has typed errors and swappable services under Effect (ADR 0004), and moving file and run storage onto an agent framework would buy nothing and put Article IV at risk. Mastra sits above those services.

A hosted model behind an API key was rejected for the default path, because an unpinned judge makes an eval unreproducible and the lab had no key. A judge model can still be configured per scorer where a question genuinely needs one.

Storage is LibSQL in `.mastra/lab.db`, ignored by git. Datasets, experiment results, scores and traces are local working state and are rebuilt by `bun run lab:seed`. A result that matters still belongs in a tracked run folder under `runs/`.
