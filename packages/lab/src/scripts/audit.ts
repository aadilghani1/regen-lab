import { auditEvidence } from "../capabilities/evidence.ts"
import { citationRegistry, loadNotes } from "../capabilities/literature.ts"
import { verifyAllBenchmarks } from "../capabilities/simulation.ts"

const benchmarks = verifyAllBenchmarks(3)
const disagreeing = benchmarks.filter((verdict) => !verdict.agrees)
const evidence = auditEvidence()
const notes = loadNotes()
const abstractOnly = notes.filter((note) => !note.hasLocator)

console.log("Article III: benchmarks")
for (const verdict of benchmarks) {
  console.log(
    `  ${verdict.agrees ? "holds" : "CHANGED"}  ${verdict.scenario} expected ${verdict.expected} observed ${[...new Set(verdict.observed)].join(", ")} across ${verdict.seeds} seeds`,
  )
}

console.log("\nArticle II: evidence registry")
console.log(
  `  ${evidence.assumptionCount} assumptions: ${evidence.supported} supported, ${evidence.hypotheses} hypotheses`,
)
console.log(`  ${evidence.issues.length} structural issue(s)`)
for (const issue of evidence.issues) {
  console.log(`    ${issue.assumption}: ${issue.problem}`)
}
console.log(`  ${evidence.unverified.length} citation(s) not yet verified against a note`)
for (const entry of evidence.unverified) {
  console.log(`    ${entry.assumption}: ${entry.ref}`)
}

console.log("\nLiterature notes")
console.log(`  ${notes.length} note(s), ${citationRegistry().length} reference(s) recorded`)
for (const note of abstractOnly) {
  console.log(`    no figure or section recorded, so not verifiable: ${note.file}`)
}

const blocking = disagreeing.length + evidence.issues.length

console.log(
  `\n${blocking === 0 ? "no automated check failed" : `${blocking} automated check(s) failed`}`,
)
console.log(
  "this is not a review: a human judges the evidence and authorises the merge (Article II.6)",
)

process.exit(blocking === 0 ? 0 : 1)
