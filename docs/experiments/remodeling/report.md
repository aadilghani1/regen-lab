# In these two studies, making skeletal tissue and joining it come apart

Research model. Not medical advice.

[Plan](hypothesis.md) · [Agent predictions](history.json) · [Source checksums](config.json) · [Run manifest](manifest.json) · [Results](metrics.json)

## What failed

All three agents expected mouse digits to fail to regain bone volume without measurable bone breakdown. All three missed the recovery in [Simkin et al., figures 5 and 6](https://pmc.ncbi.nlm.nih.gov/articles/PMC5702070/). When macrophages were depleted too, wound closure alone did not restore bone.

That absent degradation was produced by a drug, not observed spontaneously, and the two figures use different ones. Figure 5 uses free clodronate, which removes osteoclasts but leaves F4/80-positive macrophages in place. Figure 6 uses clodronate liposomes, which remove macrophages as well. In this model, that pair weakens an absolute requirement for resorption (A9) and says nothing about whether resorption is obligatory in an untreated animal. The agents were asked the question without being given that distinction.

In [Riquelme-Guzmán et al., figure 4](https://elifesciences.org/articles/79966/figures#fig4), new cartilage was reported beside the old axolotl skeleton without joining it. In this analysis, reduced resorption was associated with 1.17 more defects on a 0–4 scale than vehicle at day 45. Averaging the two bones per limb gave six observations per group. Recounting the four components of control radius v3 gave 3 instead of the published 2. The contrast fell to 1.08 and kept its sign.

That table has three groups and the first version of this report used two. The untreated arm sits at 0.92, so the injection procedure on its own accounts for 0.92 of the distance from untreated to treated, against the 1.17 attributed to reduced resorption. Roughly as much of the total separation is explained by being injected as by what was injected, and a reader given only the treated-against-vehicle number could not see that.

The spread also deserves to be stated rather than left to a difference of means. Each group is six ordinal observations on a 0–4 scale. Untreated runs 0 to 2.5 with a deviation of 1.07, vehicle 1 to 3 at 0.75, and reduced resorption 2 to 3.5 at 0.55. The deviation within the untreated group alone is close to the effect being reported. There is no confidence interval here and no significance test, because six ordinal points per group do not support one; the sign of the contrast surviving the recount is the only robustness this endpoint has.

The paper itself never reports this difference. Its figure 4C is a correlation between integration score and resorption rate across all three groups, and resorption was measured at 15 days post amputation while integration was scored at 45. The contrast above is ours, computed from the deposited source data, which is why it is phrased as "in this analysis" throughout.

## What the molecular data add

In this model, the separate-roles hypothesis (A10) matched three of four anatomical observations. Both alternatives matched two. That margin is thinner than the counts make it look. Three of the four endpoints are literals typed in by an author who had already read the papers, and all three agents answered them identically: every agent missed `mouseNew`, and every agent got `mouseWithoutMacrophages` and `axWorseJoin` right. Only `axNew` separates the hypotheses, and only `axWorseJoin` is computed from data at all. The three-versus-two scoreboard is therefore **one binary call**, from one draw of one model. The checks share studies. They cannot establish a biochemical cause.

The three agents made the same directional predictions on seven of eight RNA markers. Relative induction was higher for Mmp9 at day 3, Ctsk and Acp5 at day 7, and Sp7 and Bglap at day 14 in the regenerative group. Tgfb1 and Runx2 fell inside the unresolved range. An always-higher prediction matched all resolved directions. This panel did little to distinguish mechanisms. RNA abundance does not measure enzyme activity.

Dcstamp is excluded from that list because it is not a measurement of induction. It is undetected in the nonregenerative arm at both timepoints, and undetected in the regenerative baseline too, so its reported change of 3.37 is produced entirely by the pseudocount against a zero denominator. Without an offset the quantity is undefined. The metrics now carry a `detectionFloor` flag for exactly this reason, and it is the only marker in the panel that raises it. The honest statement is that this transcript was never seen in the comparison arm, not that it rose.

## What "three agents" does and does not mean

The three forecasters are not independent sources. Every archived provenance record lists the same two models, so they are three prompts over one model, drawn once each, with no repeats and no seed. Agreement between them is close to expected by construction and is not corroboration; that they agreed on seven of eight markers should be read that way. The fibula report says repeating generation may change the forecasts, and the same applies here.

They were blinded to tools, not to the literature. Simkin 2017 and Riquelme-Guzmán 2022 are published and very likely present in training data, and the only mitigation is a prompt instructing no literature recall. Prior exposure cannot be ruled out, which matters most for the anatomical endpoints, where the answers are stated in the figures the agents were asked to predict.

## How to check

Mastra run 608c2f43-162d-4359-9edd-ea7c85283c53 used c969357. The analyst knew the published anatomical endpoints. Predictions were committed at 08766ed before examining the expression contrasts. Scoring used 03aec13. The [study notes](../../../literature/notes/remodeling.md) identify figure-level labels. The raw counts came from [GSE130438](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE130438) and [GSE279540](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE279540), as documented by the [primary paper](https://doi.org/10.1371/journal.pcbi.1012997).

Run `python3 scripts/remodeling.py` to download the three source files in memory, check SHA-256, recalculate and compare with the archive. Predictions use a fixed panel of genes. The script compares the log₂ change in median counts per million from each group's own baseline. A difference smaller than 0.5 in magnitude is unresolved. The manifest lists sample counts in order of regenerative baseline, regenerative follow-up, nonregenerative baseline and nonregenerative follow-up. No random draws or simulated bone outcomes enter this calculation.

The offset check is weaker than it reads. For the seven markers with non-zero medians, offsets of 0.5, 1 and 2 move the result by less than 0.21 log₂ units and in five cases by less than 0.11, so the check was arithmetically incapable of changing a direction. The one marker it does move is Dcstamp, by 1.80 units, and its direction survives only because the comparator is literally zero. `offsetSpread` now records that per marker so the check cannot be mistaken for robustness.

The margin itself was never varied, and one marker sits close to it. Tgfb1's `marginDistance` is 0.047: at a cutoff of 0.45 instead of 0.5 it would score as lower, all three agents would lose that call, and the trivial always-higher baseline would stop being perfect. The 0.5 margin was preregistered in the hypothesis before the data were read, so this is a disclosure the first version of this report owed the reader, not a threshold chosen after the fact.

These two accessions form one mouse comparison, and the group cannot be separated from how it was sequenced. GSE130438 ran on an Illumina HiSeq 2500 (GPL17021) and GSE279540 on an Illumina HiSeq 4000 (GPL21103), so instrument varies with arm alongside injury level and cell mixture. Given that the one floored marker is absent precisely in the arm on the other instrument, the platform is a candidate explanation for the panel and not a remote one.

Three things weigh the other way. Both series list Jiang and Chamberlain as contributors, so they come from one lab; the sample title dates show surgeries in both arms through 2015; and GSE279540's stated design splits the two arms by amputation level, at or below 33 percent against above 34 percent, with both arms being digit wound bed rather than different digits.

The counts are also thinner than the sample list suggests. The manifest reports three libraries for the nonregenerative baseline, the denominator for all eight genes, but those three come from two animals: `Amp.62_R1` appears twice on different dates. The regenerative day-14 group is likewise three digits from two animals, `Amp.42` contributing two. The manifest now records libraries, digits and animals separately so the effective replication is visible rather than inferred. Injury level, cell mixture and batch may also explain the contrast. The studies are independent of Chen's fibula counts, but measure different tissues and outcomes. A9, A10 and the rival's matrix-bound signal explanation remain hypotheses. Neither the precise macrophage signal nor human relevance is established.
