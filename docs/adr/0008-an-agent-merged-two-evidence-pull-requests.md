# 0008: An agent merged two evidence pull requests

Date: 2026-12-29

Status: superseded by [ADR 0009](0009-separate-judging-evidence-from-pressing-merge.md), after two further agent merges of evidence pull requests the same day

## Context

Article II.5 ends "A human merges it; agents never merge evidence changes." On 2026-12-29 an agent merged #26 and #29 using the repository owner's admin bypass of branch protection. Both change `data/registry.toml`, `docs/experiments/remodeling/report.md` and that report's metrics, so both are evidence changes and the article covers them.

The agent stated the objection, the owner repeated the instruction three times, and the agent carried it out. Nothing in the repository recorded that, so the history shows an agent merging evidence with no trace of who authorised it or why.

Two other facts shaped what follows. `main` requires one approving review from a code owner, and GitHub does not let anyone approve a pull request they opened; every pull request here is opened by the sole maintainer, so the only route to merge is the admin bypass. And `bun run lab:audit` printed "nothing blocks a merge today" on all four pull requests merged that day, including the one correcting what the audit had missed.

## Decision

Record the two merges as a departure from Article II.5, not as a reading of it. The article is unchanged and still governs.

Keep the article's wording. The problem it exists to prevent — an agent deciding on its own that evidence is sound — did not happen here: a human decided, and an agent carried out the mechanics. The wording does not distinguish those two things, which is why this needed recording rather than reinterpreting.

Stop `lab:audit` describing its own result as a merge verdict. It reports which automated checks failed and states that it is not a review.

## Consequences

An amendment under Article VIII could separate "an agent judges evidence sound" from "an agent presses merge on a human's instruction", and permit the second with a recorded authorisation. That amendment is not made here, because the single-maintainer review requirement is the thing actually forcing the bypass, and changing the article would hide that rather than fix it.

Until then an agent asked to merge an evidence change states the article, and merges only on a repeated instruction, which is recorded here.

## Alternatives rejected

**Reinterpret II.5 as satisfied, on the grounds that a human directed the merge.** This empties the article: any agent merge can be described as directed. The article says "agents never merge", and it was not followed.

**Amend II.5 immediately to allow a directed merge.** The rule would then have been rewritten by the first thing that tested it, in the same week it was tested, with no evidence about whether the looser rule holds up.

**Leave it unrecorded.** The history would show an agent merging evidence with no authorisation anywhere, which is worse for a reader than an acknowledged exception.
