# 0009: Separate judging evidence from pressing merge

Date: 2026-12-29

Status: accepted

Supersedes the decision in [ADR 0008](0008-an-agent-merged-two-evidence-pull-requests.md), which recorded the same problem and declined to amend.

## Context

Article II.5 ended "A human merges it; agents never merge evidence changes." On 2026-12-29 an agent merged four evidence pull requests — #26, #29, #11 and #12 — each on the maintainer's instruction and with their admin bypass of branch protection.

ADR 0008 recorded the first two as a departure and argued against amending, on the grounds that the rule would then have been rewritten by the first thing that tested it. Two more followed the same day. A rule set aside four times in a day is not being tested; it is being ignored, and leaving the text intact makes the repository's governance less honest rather than more.

The reason the bypass is needed at all is structural. `main` requires one approving review from a code owner, and GitHub does not let anyone approve a pull request they opened. Every pull request here is opened by the sole maintainer, so that requirement cannot be satisfied by anyone and every merge goes through the admin bypass. The article was being blamed for a branch-protection problem.

## Decision

Split the clause in two.

Article II.5 keeps the standard for calling a citation verified: a literature note recording the DOI or PMID and where in the paper the finding appears.

A new Article II.6 states what the old sentence was reaching for. An agent never decides that evidence is sound. A human reviews every evidence change and says so in writing. An agent may then carry out the merge, and records in the pull request who authorised it. Absent that authorisation, an agent does not merge an evidence change, and no instruction to "ship it" supplies it.

The old Article II.6, `regen evidence check` passing on every commit, becomes II.7.

## Consequences

The thing the rule protects is unchanged: no agent judges whether a source supports a claim. What changes is that pressing the button is no longer the protected act, because it never was the risk, and treating it as one produced four recorded violations instead of one honest rule.

"A human reviews it and says so in writing" is a weaker guarantee than a GitHub approving review, which the single-maintainer setup cannot provide. Resolving that properly means either a second code owner or dropping the approval requirement, and this amendment does neither.

References in `packages/lab` that cited II.5 for reserving evidence changes now cite II.6. References that cite II.5 for the verified-citation standard are unchanged and still correct, including the `verification-standard` scorer.

ADR 0008 is left as written. It is a dated record of a decision that was made and then reversed, and rewriting it would hide the reversal this ADR exists to show.

## Alternatives rejected

**Keep II.5 as written and keep recording exceptions.** Four exceptions in one day already outnumber any plausible reading of "never". A fifth would make the record absurd.

**Forbid agent merges outright and enforce it in tooling.** Honest, but it does not survive contact with a repository whose only maintainer cannot approve their own pull requests: the work would stop, or the rule would be bypassed again.

**Fix branch protection instead and leave the article alone.** This is the better fix for the review requirement and should still happen, but it does not address the article's conflation of judging evidence with merging it, which is what produced the violations.
