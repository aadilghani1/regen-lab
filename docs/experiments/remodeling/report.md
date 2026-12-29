# Making skeletal tissue and joining it are separate outcomes

Research model. Not medical advice.

[Plan](hypothesis.md) · [Agent predictions](history.json) · [Source checksums](config.json) · [Run manifest](manifest.json) · [Results](metrics.json)

## What failed

All three agents expected mouse digits to fail to regain bone volume without measurable bone breakdown. All three missed the recovery in [Simkin et al., figures 5 and 6](https://pmc.ncbi.nlm.nih.gov/articles/PMC5702070/). When macrophages were depleted too, wound closure alone did not restore bone. This challenges an absolute requirement for resorption (A9).

In [Riquelme-Guzmán et al., figure 4](https://elifesciences.org/articles/79966/figures#fig4), new cartilage could form beside the old axolotl skeleton without joining it. In this analysis, reduced resorption was associated with 1.17 more defects on a 0–4 scale than vehicle at day 45. Averaging the two bones per limb gave six observations per group. Recounting the four components of control radius v3 gave 3 instead of the published 2. The contrast fell to 1.08 and kept its sign.

## What the molecular data add

In this model, the separate-roles hypothesis (A10) matched three of four anatomical observations. Both alternatives matched two. The checks share studies. They cannot establish a biochemical cause.

The three agents made the same directional predictions on seven of eight RNA markers. Relative induction was higher for Mmp9 at day 3, Ctsk, Acp5 and Dcstamp at day 7, and Sp7 and Bglap at day 14 in the regenerative group. Tgfb1 and Runx2 fell inside the unresolved range. An always-higher prediction matched all six resolved directions. This panel did little to distinguish mechanisms. RNA abundance does not measure enzyme activity.

## How to check

Mastra run 608c2f43-162d-4359-9edd-ea7c85283c53 used c969357. The analyst knew the published anatomical endpoints. Predictions were committed at 08766ed before examining the expression contrasts. Scoring used 03aec13. The [study notes](../../../literature/notes/remodeling.md) identify figure-level labels. The raw counts came from [GSE130438](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE130438) and [GSE279540](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE279540), as documented by the [primary paper](https://doi.org/10.1371/journal.pcbi.1012997).

Run `python3 scripts/remodeling.py` to download the three source files in memory, check SHA-256, recalculate and compare with the archive. Predictions use a fixed panel of genes. The script compares the log₂ change in median counts per million from each group's own baseline. A difference smaller than 0.5 in magnitude is unresolved. Offsets 0.5, 1 and 2 give the same directions. The manifest lists sample counts in order of regenerative baseline, regenerative follow-up, nonregenerative baseline and nonregenerative follow-up. No random draws or simulated bone outcomes enter this calculation.

These two accessions form one mouse comparison. Injury level, cell mixture and batch may explain the contrast. The studies are independent of Chen's fibula counts, but measure different tissues and outcomes. A9, A10 and the rival's matrix-bound signal explanation remain hypotheses. Neither the precise macrophage signal nor human relevance is established.
