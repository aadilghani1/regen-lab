# Which signals could connect macrophages to skeletal repair?

Trigger and progenitor pool · 2026-12-29 · Codex

## Question and prediction
Under A11, a direct macrophage signal should have a detectable source and a compatible receptor in connective tissue. Three independent Mastra agents explain and predict a TGF-β1, IGF-1 or PDGF-B route. Lrp1 is a separate source check because RNA cannot distinguish soluble from membrane LRP1.

## What would falsify it
A missing source enrichment or receptor challenges the RNA prediction in that context. A well-measured alternative cell source challenges macrophage specificity. Missing annotations and small populations are unresolved. No RNA comparison establishes transfer, necessity or sufficiency.

## Planned analyses
Freeze the answers before reading signal values. Use GSE143888 mouse digits at days 11, 12, 14 and 17, GSE292578 wild-type mouse callus at days 4 and 7, and GSE121737 axolotl limb samples at days 3, 14 and 23. Compare intact perfusion to ischemia in callus. Uninjured digits are a reference.

- Use cells with at least 500 counts. Identify macrophage-like cells by at least two of C1qa, C1qb, C1qc, Csf1r, Adgre1, Cd68, Mpeg1, Marco, Mertk. Connective cells require two of Col1a1, Col1a2, Dcn, Lum, Prrx1. Exclude cells meeting both definitions. Repeat with three markers. Axolotl assignments are exploratory protein-name matches.
- Within each sample require 20 cells per population. A source must have at least five positive macrophage-like cells and at least twice the counts per million of the other eligible cells. Require at least 5% of connective cells expressing each receptor transcript, separately. A study passes if a strict majority of its evaluable regenerative samples pass. No pooling cells across samples. Check one-marker-family bias by collapsing C1q genes to one vote.
- For each callus day compare macrophage-like ligand counts per million under intact perfusion and ischemia. Higher requires both days higher. No causal inference. Same study days are not independent replicates.
- Deterministic analysis, no simulation or new growth rule. The hypotheses and cell classification thresholds are unverified. Report failures and sensitivity as well as matches.
