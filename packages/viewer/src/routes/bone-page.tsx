import { useState } from "react"
import manifest from "../../../../docs/experiments/remodeling/manifest.json"
import metrics from "../../../../docs/experiments/remodeling/metrics.json"

const groups = { u: "Untreated", v: "Vehicle control", z: "Reduced resorption" } as const
const sourceStyle = "underline underline-offset-4 decoration-ink-muted"
const signed = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2)

export const BonePage = () => {
  const [recount, setRecount] = useState(false)
  const scores = manifest.integration[recount ? "recounted" : "reported"]
  return (
    <article className="mx-auto max-w-4xl space-y-8 pb-8">
      <header className="max-w-2xl space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          In two studies, new tissue formed and still failed to join.
        </h1>
        <p className="text-ink-secondary">
          Axolotls were reported to form new cartilage even where old tissue remained. Mouse digits
          recovered bone volume without detectable breakdown when the wound closed and macrophages
          remained, after a drug removed the cells that break bone down. These are readings of two
          published experiments, not results of this model.
        </p>
      </header>
      <section className="rounded-xl border border-border bg-surface-1 p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-lg">Axolotl · How well did the bones join?</h2>
            <p className="text-sm text-ink-secondary">
              Mean defect score at day 45 · 0 is best, 4 is worst
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={recount}
              onChange={(event) => setRecount(event.target.checked)}
            />
            Recount components
          </label>
        </div>
        <div className="space-y-4" aria-live="polite">
          {Object.entries(scores).map(([key, values]) => {
            const mean = values.reduce((sum, n) => sum + n, 0) / values.length
            return (
              <div
                key={key}
                className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr_3rem] text-sm"
              >
                <span>{groups[key as keyof typeof groups]}</span>
                <div className="col-start-1 col-span-2 sm:col-start-2 sm:col-span-1 h-5 bg-surface-0 rounded-sm overflow-hidden">
                  <div
                    className={key === "z" ? "h-full bg-accent" : "h-full bg-ink-muted"}
                    style={{ width: mean * 25 + "%" }}
                  />
                </div>
                <span className="font-medium tabular-nums text-right col-start-2 row-start-1 sm:col-start-3">
                  {mean.toFixed(2)}
                </span>
              </div>
            )
          })}
        </div>
        <p className="text-sm text-ink-secondary">
          Six limbs per group, averaging radius and ulna within each limb. One control radius totals
          2 in the paper and 3 from its components. Both readings give the same ranking.{" "}
          <a className={sourceStyle} href="https://elifesciences.org/articles/79966/figures#fig4">
            Figure 4
          </a>
        </p>
      </section>
      <section className="grid gap-6 md:grid-cols-[3fr_2fr]">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Mouse · RNA changes in digit tissue</h2>
          <p className="text-sm text-ink-secondary">
            Change from baseline in regenerating digits minus change in nonregenerating digits, log₂
            scale.
          </p>
          {Object.entries(metrics.markers).map(([gene, row]) => (
            <div
              key={gene}
              className="grid grid-cols-[4.3rem_3rem_1fr_3.4rem] text-sm tabular-nums items-center"
            >
              <strong className="font-medium">{gene}</strong>
              <span className="text-ink-secondary">{row.day} d</span>
              <div className="relative h-6">
                <div className="absolute left-[20%] h-full border-l border-ink-muted" />
                <div
                  className={
                    row.detectionFloor
                      ? "absolute top-1 h-4 bg-ink-muted/40 border border-dashed border-ink-muted"
                      : row.direction === "unresolved"
                        ? "absolute top-1 h-4 bg-ink-muted"
                        : "absolute top-1 h-4 bg-accent"
                  }
                  style={{
                    left: 20 + Math.max(Math.min(row.delta, 0), -1) * 20 + "%",
                    width: Math.min(Math.abs(row.delta), 4) * 20 + "%",
                  }}
                />
              </div>
              <span className="text-right">
                {signed(row.delta)}
                {row.detectionFloor ? <span title="detection floor"> *</span> : null}
              </span>
            </div>
          ))}
          <p className="text-sm text-ink-secondary">
            Gray marks changes below the 0.5 cutoff in magnitude. The two groups come from different
            datasets sequenced on different instruments, a HiSeq 2500 and a HiSeq 4000, so the
            platform cannot be separated from the group. Markers flagged as a detection floor were
            never seen in one arm, so their size reflects the pseudocount rather than a measured
            rise.
          </p>
          <div className="flex gap-4 text-sm">
            {["GSE130438", "GSE279540"].map((id) => (
              <a
                key={id}
                className={sourceStyle}
                href={"https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=" + id}
              >
                {id}
              </a>
            ))}
          </div>
        </div>
        <aside className="space-y-4 text-sm md:pl-6 md:border-l border-border">
          <h2 className="text-lg font-semibold">What the agents missed</h2>
          <p>
            All three predicted that the mouse digit would fail to regain bone volume without
            detectable bone breakdown. All three were wrong.
          </p>
          <p>
            When macrophages were also missing, wound closure alone did not restore bone. This
            leaves an open question about which signals support new tissue.
          </p>
          <a className={sourceStyle} href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5702070/">
            Mouse study, figures 5 and 6
          </a>
          <details>
            <summary className="cursor-pointer font-medium">
              Predictions versus observations
            </summary>
            {Object.entries(metrics.checks).map(([id, result]) => (
              <p key={id} className="mt-2">
                {
                  {
                    removal: "Matrix release",
                    coupling: "Separate roles",
                    rival: "Progenitor state",
                  }[id as keyof typeof metrics.checks]
                }{" "}
                · {Object.values(result.anatomy).filter(Boolean).length}/4 anatomical predictions
                matched
              </p>
            ))}
            <p className="mt-2 text-ink-secondary">
              These checks use published results and share endpoints. They cannot establish a
              mechanism in humans.
            </p>
          </details>
        </aside>
      </section>
    </article>
  )
}
