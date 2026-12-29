# In this analysis, none of the three candidate macrophage signals is enriched in its sender

Research model. Not medical advice.

[Plan](hypothesis.md) · [Agent predictions](history.json) · [Source checksums](config.json) · [Run manifest](manifest.json) · [Results](metrics.json)

## What the agents predicted and what the data show

Three agents each defended one candidate route from macrophages to connective tissue, named a rival source, and answered four yes/no questions before any matrix was read. Nine of their twelve answers could be scored. Two were right.

| Signal | Mouse digit | Mouse callus | Axolotl | Perfusion |
|---|---|---|---|---|
| TGF-β1 | predicted yes, observed no | predicted yes, observed no | unscored | predicted no, observed no |
| IGF-1 | predicted yes, observed no | predicted yes, observed no | unscored | predicted yes, observed yes |
| PDGF-B | predicted yes, observed no | predicted yes, observed no | unscored | predicted yes, observed no |

Every agent expected its own signal to be macrophage-enriched in both mouse contexts. In this analysis none was, under the thresholds frozen before the data were read.

## Where the test failed

The failure is on the sending side, not the receiving side. Receptors were widely detectable in connective tissue and cleared the 5% bar almost everywhere: Tgfbr2 reached 0.55 and Pdgfrb 0.75 of connective cells at 17 and 14 dpa. The ligands did not clear the twofold sender enrichment.

Across the four regenerating digit samples (11, 12, 14 and 17 dpa) the macrophage-to-other ratio was 1.32, 1.83, 1.32 and 1.56 for Tgfb1, never reaching twofold. For Igf1 it was 0.34, 0.38, 0.45 and 0.27, so macrophage-like cells carried *less* Igf1 per million than the cells around them in every sample. Pdgfb was the only signal to clear the bar anywhere, at 3.10 and 4.76 on days 11 and 14, but fell to 1.75 and 1.01 on days 12 and 17. Two of four is not the strict majority the plan required, so it scores as no.

In this model, that pattern supports the rival explanation each agent was asked to name — connective, vascular or platelet sources supplying these ligands — over the macrophage-source hypothesis each agent endorsed. This is the second experiment in a row where the alternative the agents were made to write down outperformed the one they argued for.

## Robustness

The digit and callus verdicts are unchanged under all three preregistered marker settings: the two-marker rule, a stricter three-marker rule, and collapsing C1qa, C1qb and C1qc to a single vote so one gene family cannot define the population on its own. No marker rule rescues any signal.

One result is not robust. IGF-1 under perfusion scored yes under the two-marker and C1q-collapsed rules and no under the three-marker rule. It is one of only two correct answers, and it flips with the cell definition, so it should not be read as a finding.

## Assumptions and their evidence status

| id | status | verified? |
|---|---|---|
| A11-macrophage-signal | hypothesis | no |

A11 is unchanged in status and now carries a negative result. No benchmark outcome changed; this experiment adds no growth rule and no termination path.

## Limitations

RNA abundance is not secretion, not activation and not necessity. A cell transcribing a ligand may never release usable protein, and a cell without the transcript may still present it. Nothing here establishes transfer between cells, and nothing here is evidence about human tissue.

The callus verdict rests on a single evaluable sample. At day 7 only 15 macrophage-like cells passed the count filter, below the 20 the plan required, so that sample is reported as not evaluable rather than quietly included. The day 4 sample carried 109 macrophage-like and 505 connective cells.

The marker rules are ours, not the original authors' annotations, and the digit PDGF-B result is genuinely borderline: a twofold bar is a choice, and a lower one would have flipped that verdict. The two mouse studies differ in species context, injury and platform, and are not replicates of each other.

Two counting caveats. The four digit samples are four separate animals, but each callus "sample" is a condition group that may pool animals, so the callus verdict is not replicated at the animal level and its effective n is unknown from the deposited metadata. Separately, the enrichment test divides by the other cells' counts per million; where that denominator is zero a ligand would pass on a detection floor rather than on enrichment. That did not occur here — every evaluable sample had a non-zero denominator — but the ratio is reported alongside each verdict so the reader can see it rather than take the pass on trust.

The axolotl arm is unscored, not failed. GSE121737 deposits counts against Trinity transcript identifiers, and its assembly FASTA headers carry only length and path fields with no gene symbols, so the protein-name matching the plan assumed cannot be done from the deposited files. Assigning symbols would need an alignment pipeline whose mapping would itself be unvalidated, and choosing one after seeing the mouse results would defeat the freeze. Three of the twelve predictions therefore have no verdict.

## How to check

The agents answered at commit `4f79bc5`, archived at `21705ab`, before any matrix was downloaded. Scoring code landed afterwards at `1ffe63a`. The run folder is `runs/macrophages/14898971-df55-4250-939b-f658a05af233/1ffe63a`.

Run `python3 scripts/macrophages.py` to fetch all eleven source files, verify every SHA-256 digest, recompute and compare against the archive. Sources are [GSE143888](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE143888) for mouse digit regeneration and [GSE292578](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE292578) for fracture callus with intact and ischemic perfusion, with the study-level reading in the [literature note](../../../literature/notes/macrophage-signals.md).

Sample labels in the callus matrix were not taken on trust. Each cell's transcript total was recomputed from the matrix and checked against the deposited metadata: 15,189 of the 15,190 cells with data match exactly, the exception being the single cell with zero counts. No cells are pooled across samples, and the calculation contains no random draws and no simulated bone outcome.

## Next question

Whether a sender-enrichment test on RNA is the right instrument at all. Receptors were detectable nearly everywhere while no ligand cleared the sender bar, which may say more about the test than about the biology. A measurement of protein, or of a signal downstream of the receptor, would discriminate better than counting transcripts in the cell of origin.
