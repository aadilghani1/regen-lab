# Can an agent predict skeletal bridging in an axolotl fibula?

> Research model. Not medical advice.

[Hypothesis](hypothesis.md) · [Study note](../../../literature/notes/chen-2015-fibula.md) · [Frozen predictions](forecast/config.json) · [Agent responses](forecast/history.json) · [Scores](forecast/metrics.json) · [Additional comparison](challenge/metrics.json)

## Result

In this model, under assumption A8, the agent predicting a sharp decline beat the gradual agent and both planned controls. **A simpler rule added after seeing the results beat both agents.** This retrospective comparison establishes neither a mechanism nor a new biological discovery.

Two Claude Code agents ran in parallel through Mastra. Each saw the same two counts, 8/10 at 10% and 0/10 at 50%. Neither had tools. The developer had seen the full published table. Prior exposure during model training cannot be ruled out. The 0.40 contrast dividing the roles was a design choice.

The outcome is spontaneous skeletal bridging at three months, including cartilage. In [Chen et al., 2015, Table 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC4476796/#pone.0130819.t003), 7 of 8 limbs bridged at 20% and 0 of 8 at 40%. Gaps are percentages of original fibula length.

| Forecast | 20% gap | 40% gap | Mean Brier loss ↓ |
|---|---:|---:|---:|
| Nearest observed rate, post hoc | 80% | 0% | 0.05750 |
| Sharp decline agent | 70% | 5% | 0.07125 |
| Linear interpolation | 60% | 20% | 0.11250 |
| Gradual decline agent | 55% | 19% | 0.12555 |
| Pooled training rate | 40% | 40% | 0.24750 |

Each bridged limb contributes (1 − p)², each other limb p². Divide the sum by 16. The nearest rule copies the closer training rate and averages at the midpoint. Its apparent advantage needs a fresh test. The sharp forecast's advantage over linear interpolation does not locate a biological threshold. The agents' additional refutation criteria require observations absent from Table 3.

## Robustness and provenance

At commit `fe3f982`, the [tracked forecast](forecast/manifest.json) recorded both outputs before scoring. The sharp agent remained first among the four planned competitors under each possible single-outcome reversal. This is a sensitivity check on fixed forecasts. Repeating agent generation may change the forecasts. Exact replay needs no random seeds.

The separate [tracked simulator controls](controls.tar.gz) at the same commit covered all five catalog scenarios at seeds 0, 1 and 2. All reproduced their expected outcomes including uncontrolled growth without termination. These checks cover model regressions only. The simulator has no fibula endpoint. Commit `a170edf` produced the [post hoc challenge](challenge/manifest.json) from the frozen pair.

## Assumptions and limitations

A8-fibula-gap-response remains an unverified hypothesis in the pattern module. The published counts were transcribed from the cited table. This single study provides two evaluation groups and no animal-level covariance. Bone strength, mineralization, biochemical causes, mouse repair and human outcomes remain outside the test. The agents suggested explanations involving tissue overlap and mechanical stability. Neither is measured here.

## Next question

The largest disagreement on the unobserved grid was at 35%. The sharp agent predicted 12% bridging and the gradual agent 26%. The nearest rule predicts 0%. The December 29 [Europe PMC search](../../../literature/search-log.jsonl) did not identify a comparable independent count at 35%. A [femur study](https://pmc.ncbi.nlm.nih.gov/articles/PMC9246919/) concerns a different bone and timeframe. Leave the prediction open. A different paper alone cannot guarantee an independent cohort.

## Replay and extension

From the repository root with Bun and dependencies installed, replay the archived pair offline.

```sh
bun run lab:bone --replay docs/experiments/fibula/forecast
```

With a clean checkout, run the additional baseline or generate a new pair using the local Claude Code plan. Keep every pair separate. Choosing the best rerun invalidates the comparison.

```sh
bun run lab:bone --challenge docs/experiments/fibula/forecast
bun run lab:bone
```

For independent testing, review the primary source and cohort overlap. Register a licensed file in `data/registry.toml` with a distinct ID beginning with `fibula-`, source URL, accession, license and SHA-256. Save it as `data/<id>.json`. Use the exact fields in [replicationSchema](../../../packages/lab/src/capabilities/fibula.ts), including a DOI, locator, independence review and grouped counts. Commit the reviewed inputs, then run `bun run lab:bone --external docs/experiments/fibula/forecast <id>`. The scorer requires the frozen gap and matching endpoint. A human must verify provenance and independence. Results are saved under `runs/fibula-challenges/`.
