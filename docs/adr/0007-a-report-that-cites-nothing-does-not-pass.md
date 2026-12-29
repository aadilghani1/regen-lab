# A report that cites nothing does not pass the Constitution gate

`meetsConstitution` requires that `citation-grounding` produced a score at all, in addition to every scorer that produced one clearing its bar. An output with no DOI, no PMID and no narrative reference therefore fails the gate rather than passing it.

The reason is that the scorer returns `notScorable` when it finds nothing to judge, and `meetsConstitution` treats a `null` score as "this scorer does not apply here". That default is right for most scorers: `termination-shipped` has nothing to say about a report that proposes no growth rule, and blocking on its silence would be noise. It is wrong for citation grounding, because an output that cites nothing is not a report the Constitution has no opinion about. Article II.4 says a reference that cannot be found is not evidence; a claim with no reference at all is further from evidence, not closer. Without this condition the research loop accepted "In this model, the shape was correct" as constitutional, which is the exact failure the gate exists to catch, and `packages/lab/test/fibula.test.ts` pins it.

The condition is named `hasCheckableCitation` rather than written inline. An earlier version expressed it as `scores.some((entry) => entry.scorer === "citation-grounding" && entry.score === 1)`, folded into a research pull request with an empty commit body. That form had two problems beyond being undocumented. It duplicated a bar that the `GATE_SCORERS` branch already enforces, so the same rule lived in two places with two different spellings. And it sat directly beside a test asserting that a scorer finding nothing to judge does not block, which it contradicted for one scorer while appearing to agree; the contradiction was hidden by adding a passing `citation-grounding` row to that test's input rather than resolved. A rule that decides whether work is publishable should be legible at the point where it is applied.

## What this does not do

It does not require a citation to be *correct*, only present and recorded here. Grading the reference against the claim it supports is what a human reviewer does under Article II.5, and no scorer in this repository substitutes for that.

It does not apply to reports written by hand. The scorers run over research-loop output, not over `docs/experiments/`, so a report committed by a person is governed by review, not by this gate. Two reports merged in #24 would have scored zero under it, because their literature note listed DOIs on a line the note parser does not read. That was a parsing bug and is fixed, but it is worth recording that the gate did not catch it and was never positioned to.

## Considered options

Reverting the condition was tried and rejected: it restores the documented `null` semantics at the cost of letting uncited claims through, which is the worse of the two failures.

Making the scorer return 0 instead of `notScorable` for an uncited output was rejected because it overloads the score. Zero means "every reference here is unrecorded", which is a different finding from "there are no references", and the reason strings should keep saying which.
