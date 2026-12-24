import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { parse as parseToml } from "smol-toml"
import { z } from "zod"
import { FINDINGS_PATH, FULL_TEXT_DIRECTORY, NOTES_DIRECTORY } from "../paths.ts"
import { loadAssumptions } from "./evidence.ts"

const finding = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  text: z.string().min(1),
  implication: z.string().min(1),
  doi: z.string().optional(),
  pmid: z.string().optional(),
  location: z.string().optional(),
  anchor: z.string().optional(),
})

const findingsFile = z.strictObject({ finding: z.array(finding).default([]) })

export type Finding = z.output<typeof finding>

export const loadFindings = (): readonly Finding[] => {
  if (!existsSync(FINDINGS_PATH)) return []
  const parsed = findingsFile.safeParse(parseToml(readFileSync(FINDINGS_PATH, "utf8")))
  return parsed.success ? parsed.data.finding : []
}

const DOI_PATTERN = /10\.\d{4,9}\/[-._;()/:a-z0-9]+/gi
const PMID_PATTERN = /\b(?:pmid|pubmed)\s*[:#]?\s*(\d{7,8})\b/gi
const NARRATIVE_REFERENCE =
  /\b[A-Z][a-zA-Z-]+\s+(?:et\s+al\.?|and\s+[A-Z][a-zA-Z-]+|&\s*[A-Z][a-zA-Z-]+)[,.]?\s*\(?(?:19|20)\d{2}\)?/g
const TRAILING_SENTENCE = /\.[A-Z][a-zA-Z]*$/
const ASSUMPTION_PATTERN = /\bA\d+-[a-z0-9-]+\b/g
const LOCATOR_PATTERN = /\b(fig(?:ure)?\.?\s*\d|results|discussion|methods|table\s*\d|§)/i

const unique = (values: readonly string[]): readonly string[] => [...new Set(values)]

const TRAILING_CHARACTERS = new Set([..." \t\n\r\f\v.,;:)]}>\"'"])

const withoutTrailingCharacters = (value: string): string => {
  let end = value.length
  while (end > 0 && TRAILING_CHARACTERS.has(value.charAt(end - 1))) end -= 1
  return value.slice(0, end)
}

const normaliseDoi = (value: string): string =>
  withoutTrailingCharacters(value).replace(TRAILING_SENTENCE, "").toLowerCase()

export interface LiteratureNote {
  readonly file: string
  readonly title: string
  readonly dois: readonly string[]
  readonly pmids: readonly string[]
  readonly assumptions: readonly string[]
  readonly hasLocator: boolean
  readonly text: string
}

const citationLineOf = (text: string): string =>
  text.split("\n").find((line) => /^-\s*DOI\s*\/\s*PMID/i.test(line)) ?? ""

const withoutDois = (text: string): string => text.replaceAll(DOI_PATTERN, " ")

export const loadNotes = (): readonly LiteratureNote[] => {
  if (!existsSync(NOTES_DIRECTORY)) return []
  return readdirSync(NOTES_DIRECTORY)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .map((file) => {
      const text = readFileSync(join(NOTES_DIRECTORY, file), "utf8")
      const citationLine = citationLineOf(text)
      return {
        file,
        title: (text.split("\n")[0] ?? "").replace(/^#\s*/, ""),
        dois: unique([...citationLine.matchAll(DOI_PATTERN)].map((m) => normaliseDoi(m[0]))),
        pmids: unique([...withoutDois(citationLine).matchAll(PMID_PATTERN)].map((m) => m[1] ?? "")),
        assumptions: unique([...text.matchAll(ASSUMPTION_PATTERN)].map((m) => m[0])),
        hasLocator: LOCATOR_PATTERN.test(text),
        text,
      }
    })
}

export interface FullTextReceipt {
  readonly accession: string
  readonly title: string
  readonly doi: string | null
  readonly pmid: string | null
  readonly licenseCode: string | null
  readonly sourceUrl: string | null
  readonly sha256: string | null
}

const receipt = z.object({
  accession: z.string(),
  title: z.string().default(""),
  doi: z.string().nullish(),
  pmid: z.union([z.string(), z.number()]).nullish(),
  license_code: z.string().nullish(),
  source_url: z.string().nullish(),
  sha256: z.string().nullish(),
})

export const loadFullTextReceipts = (): readonly FullTextReceipt[] => {
  if (!existsSync(FULL_TEXT_DIRECTORY)) return []
  return readdirSync(FULL_TEXT_DIRECTORY)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .flatMap((file) => {
      const parsed = receipt.safeParse(
        JSON.parse(readFileSync(join(FULL_TEXT_DIRECTORY, file), "utf8")),
      )
      if (!parsed.success) return []
      const value = parsed.data
      return [
        {
          accession: value.accession,
          title: value.title,
          doi: value.doi === undefined || value.doi === null ? null : normaliseDoi(value.doi),
          pmid: value.pmid === undefined || value.pmid === null ? null : String(value.pmid),
          licenseCode: value.license_code ?? null,
          sourceUrl: value.source_url ?? null,
          sha256: value.sha256 ?? null,
        },
      ]
    })
}

export interface KnownCitation {
  readonly doi: string | null
  readonly pmid: string | null
  readonly sources: readonly string[]
}

export const citationRegistry = (): readonly KnownCitation[] => {
  const assumptions = loadAssumptions()
  const fromAssumptions = assumptions.ok
    ? assumptions.assumptions.flatMap((entry) =>
        entry.citations.map((citation) => ({
          doi: citation.doi === undefined ? null : normaliseDoi(citation.doi),
          pmid: citation.pmid ?? null,
          source: `assumption:${entry.id}`,
        })),
      )
    : []
  const fromFindings = loadFindings().map((entry) => ({
    doi: entry.doi === undefined ? null : normaliseDoi(entry.doi),
    pmid: entry.pmid ?? null,
    source: `finding:${entry.id}`,
  }))
  const fromNotes = loadNotes().flatMap((note) =>
    note.dois.map((doi) => ({ doi, pmid: note.pmids[0] ?? null, source: `note:${note.file}` })),
  )
  const fromReceipts = loadFullTextReceipts().map((entry) => ({
    doi: entry.doi,
    pmid: entry.pmid,
    source: `full-text:${entry.accession}`,
  }))
  const merged = new Map<string, { doi: string | null; pmid: string | null; sources: string[] }>()
  for (const entry of [...fromAssumptions, ...fromFindings, ...fromNotes, ...fromReceipts]) {
    const key = entry.doi ?? (entry.pmid === null ? "" : `pmid:${entry.pmid}`)
    if (key === "") continue
    const existing = merged.get(key)
    if (existing === undefined) {
      merged.set(key, { doi: entry.doi, pmid: entry.pmid, sources: [entry.source] })
    } else {
      existing.sources.push(entry.source)
      if (existing.pmid === null) existing.pmid = entry.pmid
    }
  }
  return [...merged.values()].map((entry) => ({
    doi: entry.doi,
    pmid: entry.pmid,
    sources: unique(entry.sources),
  }))
}

export const extractCitations = (
  text: string,
): {
  readonly dois: readonly string[]
  readonly pmids: readonly string[]
  readonly narrative: readonly string[]
} => ({
  dois: unique([...text.matchAll(DOI_PATTERN)].map((m) => normaliseDoi(m[0]))),
  pmids: unique([...withoutDois(text).matchAll(PMID_PATTERN)].map((m) => m[1] ?? "")),
  narrative: unique([...text.matchAll(NARRATIVE_REFERENCE)].map((m) => m[0].trim())),
})

export interface CitationVerdict {
  readonly reference: string
  readonly known: boolean
  readonly hasNote: boolean
  readonly noteHasLocator: boolean
  readonly sources: readonly string[]
}

export const verifyCitation = (reference: string): CitationVerdict => {
  const normalised = normaliseDoi(reference.trim())
  const registry = citationRegistry()
  const notes = loadNotes()
  const match = registry.find(
    (entry) => entry.doi === normalised || entry.pmid === reference.trim(),
  )
  const note = notes.find(
    (entry) => entry.dois.includes(normalised) || entry.pmids.includes(reference.trim()),
  )
  return {
    reference,
    known: match !== undefined,
    hasNote: note !== undefined,
    noteHasLocator: note?.hasLocator ?? false,
    sources: match?.sources ?? [],
  }
}
