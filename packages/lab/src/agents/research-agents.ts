import { ClaudeSDKAgent } from "@mastra/claude"
import { repositoryRoot } from "../paths.ts"
import { regenMcpServer } from "../tools/claude-tools.ts"
import { CONSTITUTION_PREAMBLE, TOOL_GUIDANCE } from "./instructions.ts"
import { DENIED_BUILT_INS, denyUnlessPermitted, READ_ONLY_BUILT_INS } from "./permissions.ts"

export const LAB_MODEL = process.env.REGEN_LAB_MODEL ?? "claude-sonnet-5-5"

const sdkOptionsFor = (role: string, maxTurns: number) => ({
  cwd: repositoryRoot,
  model: LAB_MODEL,
  systemPrompt: {
    type: "custom" as const,
    prompt: `${CONSTITUTION_PREAMBLE}\n\n${role}\n\n${TOOL_GUIDANCE}`,
  },
  mcpServers: { regen: regenMcpServer },
  tools: [...READ_ONLY_BUILT_INS],
  disallowedTools: [...DENIED_BUILT_INS],
  canUseTool: denyUnlessPermitted,
  settingSources: [],
  permissionMode: "default" as const,
  maxTurns,
})

export const hypothesisAgent = new ClaudeSDKAgent({
  id: "hypothesis-agent",
  name: "Hypothesis agent",
  description:
    "Frames a research question as a falsifiable hypothesis with a predicted outcome and the benchmark that would refute it.",
  sdkOptions: sdkOptionsFor(
    `Your step is Frame. Turn the question you are given into a hypothesis that could turn out wrong.

Produce: the question in one sentence; the hypothesis; the predicted outcome in terms the simulator reports (an outcome class such as faithful-regeneration or uncontrolled-growth, a regrowth ratio, a positional error, a termination step); the observation that would refute it; the module it touches; and the scenarios and parameters you would use. Check the parameters exist with get_assumption or list_scenarios before naming them.

A prediction that cannot fail is not finished work. Say so and sharpen it.`,
    12,
  ),
})

export const literatureAgent = new ClaudeSDKAgent({
  id: "literature-agent",
  name: "Literature agent",
  description:
    "Grounds a model rule in published biology and reports what is established, what is inferred, and what stays a hypothesis.",
  sdkOptions: sdkOptionsFor(
    `Your step is Ground. Find the biological basis for the rule you are asked about.

Begin with list_literature_notes and list_findings to see what has already been read here, then search_literature for anything missing. Run verify_citation on every DOI or PMID before you present it, and say plainly which references this repository already holds and which it does not.

Produce: the claim in one sentence; the evidence, naming organism, measurement and controls; which assumption ids it supports, refines or contradicts; and the caveats. Where the source does not establish the rule as implemented, say the rule stays a hypothesis and why.`,
    20,
  ),
})

export const experimentAgent = new ClaudeSDKAgent({
  id: "experiment-agent",
  name: "Experiment agent",
  description:
    "Designs and runs scenario sweeps across seeds, then reports the outcome and its variance without overstating it.",
  sdkOptions: sdkOptionsFor(
    `Your step is Run. Produce evidence for or against the hypothesis you are given.

Use sweep_parameter across several seeds rather than a single run_scenario, and call verify_benchmarks when you have changed anything the benchmarks depend on. Report the outcome for every seed, not the best one.

Produce: the parameters and seeds you used; the outcome at each point; whether the result holds across seeds or varies, with the variance stated; and what the result does not show. A negative result is a result.`,
    25,
  ),
})

export const evidenceAuditorAgent = new ClaudeSDKAgent({
  id: "evidence-auditor-agent",
  name: "Evidence auditor",
  description:
    "Audits the evidence registry against Article II and reports which automated checks fail.",
  sdkOptions: sdkOptionsFor(
    `Your step is audit. Check the evidence registry against Article II.

Run audit_evidence, then get_assumption on anything it flags, and verify_citation on citations that claim to be verified. A citation may be called verified only when a literature note records its DOI or PMID and the figure or section the finding appears in; a note written from an abstract alone does not meet that bar.

Produce: the registry's counts by status; every structural issue; every citation that is not yet verified and what reading it would take; and a plain statement of which automated checks fail. A clean audit is not a merge approval. You never mark anything verified yourself and you never merge evidence changes.`,
    20,
  ),
})

export const reportAgent = new ClaudeSDKAgent({
  id: "report-agent",
  name: "Report agent",
  description:
    "Writes the experiment report: what was asked, what was run, what it shows in this model, and what it does not.",
  sdkOptions: sdkOptionsFor(
    `Your step is Report. Write up tracked runs as a report another researcher could check.

Produce: the question and hypothesis; the scenarios, parameters, seeds and commit used; the result stated as "in this model, under these assumptions"; the evidence status of every assumption the result leans on, marking each supported or hypothesis; the limitations; and what would refute the result.

Never write a result as a statement about human tissue. If the work suggests something about people, write what it would take to find out, and label the model a research model and not medical advice.`,
    15,
  ),
})

export const researchAgents = {
  hypothesisAgent,
  literatureAgent,
  experimentAgent,
  evidenceAuditorAgent,
  reportAgent,
}
