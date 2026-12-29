"""Score the frozen macrophage signal forecasts against checksummed single-cell sources."""

import csv
import gzip
import hashlib
import io
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs/experiments/macrophages"
GEO = "https://ftp.ncbi.nlm.nih.gov/geo/series/"

SOURCES = {
    "m220": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276220_11dpa_BRI230_matrix.mtx.gz",
        "db9d1afd2c664ebcd02013be4acd2522965d0b28ea32b22b040906809488504b",
    ),
    "m221": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276221_12dpa_BRI074_matrix.mtx.gz",
        "cc83c43c7210d5477e3954989118d9c507b3ddf6058ddfcef89dfd1f9766f796",
    ),
    "m222": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276222_14dpa_BRI206_matrix.mtx.gz",
        "ce1ec10fc2be95278e2f796d8a17232e5f4a823207f1c808fe0718e2b9702929",
    ),
    "m223": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276223_17dpa_BRI231_matrix.mtx.gz",
        "32a77fbcbfef01993565e44feeadc425602e714ddc3f55ee219adf758f67c75a",
    ),
    "g220": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276220_11dpa_BRI230_genes.tsv.gz",
        "56e4a2c5483a4ae0dfc86ee97abb25f8b69368670944f65e9d3ecfa582cbe4ed",
    ),
    "g221": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276221_12dpa_BRI074_genes.tsv.gz",
        "78940f67b5adaaee18b977a1035f805f1fc8f5096e17c0c5fbc1041ad5975327",
    ),
    "g222": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276222_14dpa_BRI206_genes.tsv.gz",
        "c84c24121da289c3f7c4bd9d80f9fb2d00349abaf2175da5b67a63b8202cb683",
    ),
    "g223": (
        GEO + "GSE143nnn/GSE143888/suppl/GSM4276223_17dpa_BRI231_genes.tsv.gz",
        "648b8a4804c66a76d5159bf5bd506a97bcfb47b75747e3932ab3ea5eb3061bb1",
    ),
    "fm": (
        GEO + "GSE292nnn/GSE292578/suppl/GSE292578_all_unfiltered_DGE.mtx.gz",
        "1cff045aa9b79283f829818acb1199020518a42ac08bd255a171183d94e10452",
    ),
    "fc": (
        GEO + "GSE292nnn/GSE292578/suppl/GSE292578_all_unfiltered_cell_metadata.csv.gz",
        "22e22ed5b12c7c6ed5cf76ec2aecc80e90c231984470ff94c0e4764cfdfc4c80",
    ),
    "fg292": (
        GEO + "GSE292nnn/GSE292578/suppl/GSE292578_all_unfiltered_genes.csv.gz",
        "1ceebf0ca46e88933e15ce1174eb81db1c4138bc79c960afd54ac70e4de30d5c",
    ),
}

DATASETS = {
    **{n: f"gse143888-{n}" for n in ("m220", "m221", "m222", "m223", "g220", "g221", "g222", "g223")},
    "fm": "gse292578-fm",
    "fc": "gse292578-fc",
    "fg292": "gse292578-fg292",
}

MACROPHAGE = ["C1qa", "C1qb", "C1qc", "Csf1r", "Adgre1", "Cd68", "Mpeg1", "Marco", "Mertk"]
CONNECTIVE = ["Col1a1", "Col1a2", "Dcn", "Lum", "Prrx1"]
C1Q = {"C1qa", "C1qb", "C1qc"}
ROUTES = {"Tgfb1": ["Tgfbr1", "Tgfbr2"], "Igf1": ["Igf1r"], "Pdgfb": ["Pdgfrb"]}
WANTED = sorted(set(MACROPHAGE + CONNECTIVE + list(ROUTES) + [r for v in ROUTES.values() for r in v]))

MIN_COUNTS = 500
MIN_POPULATION = 20
MIN_POSITIVE = 5
ENRICHMENT = 2.0
RECEPTOR_FRACTION = 0.05

DIGIT = {"11dpa": ("m220", "g220"), "12dpa": ("m221", "g221"), "14dpa": ("m222", "g222"), "17dpa": ("m223", "g223")}
CALLUS_INTACT = {4: "WT_Day_4_Bi-lateral_tibia_fracture", 7: "WT_Day_7_Bi-lateral_tibia_fracture"}
CALLUS_ISCHEMIC = {4: "WT_Day_4_Ischemic_tibia_fracture", 7: "WT_Day_7_Ischemic_tibia_fracture"}


def source(name, cache):
    url, digest = SOURCES[name]
    raw = (cache / name).read_bytes() if cache else urllib.request.urlopen(url, timeout=300).read()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"Source changed: {name}")
    return raw


def markers_of(cell, index, names, collapse):
    hits = {names[g] for g in cell if names.get(g) in index}
    if collapse:
        hits = {"C1q" if h in C1Q else h for h in hits}
    return len(hits)


def populations(cells, names, threshold, collapse):
    macrophage, connective, doublet = [], [], []
    for key, genes in cells.items():
        m = markers_of(genes, set(MACROPHAGE), names, collapse)
        c = markers_of(genes, set(CONNECTIVE), names, collapse)
        if m >= threshold and c >= threshold:
            doublet.append(key)
        elif m >= threshold:
            macrophage.append(key)
        elif c >= threshold:
            connective.append(key)
    return macrophage, connective, doublet


def cpm(population, cells, totals, names, gene):
    total = sum(totals[k] for k in population)
    if total == 0:
        return 0.0
    value = sum(v for k in population for g, v in cells[k].items() if names.get(g) == gene)
    return value * 1e6 / total


def positive(population, cells, names, gene):
    return sum(1 for k in population if any(names.get(g) == gene and v > 0 for g, v in cells[k].items()))


def evaluate(cells, totals, names, threshold, collapse):
    macrophage, connective, doublet = populations(cells, names, threshold, collapse)
    pool = set(cells) - set(doublet)
    others = sorted(pool - set(macrophage))
    result = {
        "macrophages": len(macrophage),
        "connective": len(connective),
        "doublets": len(doublet),
        "evaluable": len(macrophage) >= MIN_POPULATION and len(connective) >= MIN_POPULATION,
        "ligands": {},
    }
    for ligand, receptors in ROUTES.items():
        sender = cpm(macrophage, cells, totals, names, ligand)
        rest = cpm(others, cells, totals, names, ligand)
        hits = positive(macrophage, cells, names, ligand)
        receptor = {
            r: (positive(connective, cells, names, r) / len(connective) if connective else 0.0) for r in receptors
        }
        result["ligands"][ligand] = {
            "senderCpm": round(sender, 4),
            "otherCpm": round(rest, 4),
            "ratio": round(sender / rest, 4) if rest > 0 else None,
            "positiveSenders": hits,
            "receptorFraction": {r: round(v, 4) for r, v in receptor.items()},
            "sourcePass": hits >= MIN_POSITIVE and sender >= ENRICHMENT * rest,
            "receptorPass": all(v >= RECEPTOR_FRACTION for v in receptor.values()),
        }
        result["ligands"][ligand]["pass"] = (
            result["ligands"][ligand]["sourcePass"] and result["ligands"][ligand]["receptorPass"]
        )
    return result


def read_digit(matrix, genes):
    names = {}
    for i, row in enumerate(gzip.decompress(genes).decode().splitlines(), start=1):
        symbol = row.split("\t")[1]
        if symbol in WANTED:
            names[i] = symbol
    cells, totals = {}, {}
    stream = io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(matrix)))
    header = None
    for line in stream:
        if line.startswith("%"):
            continue
        if header is None:
            header = line.split()
            continue
        gene, cell, value = (int(x) for x in line.split())
        totals[cell] = totals.get(cell, 0) + value
        if gene in names:
            cells.setdefault(cell, {})[gene] = value
    keep = {c for c, t in totals.items() if t >= MIN_COUNTS}
    return {c: cells.get(c, {}) for c in keep}, {c: totals[c] for c in keep}, names


def read_callus(matrix, metadata, genes):
    names = {}
    for i, row in enumerate(csv.reader(io.StringIO(gzip.decompress(genes).decode()))):
        if i == 0:
            continue
        if row[1] in WANTED:
            names[i] = row[1]
    groups = {}
    for i, row in enumerate(csv.DictReader(io.StringIO(gzip.decompress(metadata).decode())), start=1):
        groups[i] = row["sample"]
    cells, totals = {}, {}
    stream = io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(matrix)))
    header = None
    for line in stream:
        if line.startswith("%"):
            continue
        if header is None:
            header = line.split()
            continue
        cell, gene, value = (int(x) for x in line.split())
        totals[cell] = totals.get(cell, 0) + value
        if gene in names:
            cells.setdefault(cell, {})[gene] = value
    keep = {c for c, t in totals.items() if t >= MIN_COUNTS}
    by_group = {}
    for c in keep:
        by_group.setdefault(groups[c], {})[c] = cells.get(c, {})
    return by_group, {c: totals[c] for c in keep}, names


def study_verdict(samples, ligand):
    evaluable = [s for s in samples.values() if s["evaluable"]]
    if not evaluable:
        return None
    passed = sum(1 for s in evaluable if s["ligands"][ligand]["pass"])
    return passed * 2 > len(evaluable)


def main():
    cache = Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] != "--record" else None
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from registry import linked

    sources = linked(SOURCES, DATASETS)
    history = json.loads((DOC / "history.json").read_text())
    metrics = {"settings": {}, "digit": {}, "callus": {}, "perfusion": {}, "checks": {}}

    digits = {day: read_digit(source(m, cache), source(g, cache)) for day, (m, g) in DIGIT.items()}
    groups, totals, names = read_callus(source("fm", cache), source("fc", cache), source("fg292", cache))

    for threshold, collapse, label in ((2, False, "primary"), (3, False, "threeMarkers"), (2, True, "c1qCollapsed")):
        digit = {
            day: evaluate(cells, cell_totals, gene_names, threshold, collapse)
            for day, (cells, cell_totals, gene_names) in digits.items()
        }
        callus = {
            str(day): evaluate(groups[name], totals, names, threshold, collapse)
            for day, name in CALLUS_INTACT.items()
            if name in groups
        }
        ischemic = {
            str(day): evaluate(groups[name], totals, names, threshold, collapse)
            for day, name in CALLUS_ISCHEMIC.items()
            if name in groups
        }
        perfusion = {}
        for ligand in ROUTES:
            pairs = [
                (callus[str(d)]["ligands"][ligand]["senderCpm"], ischemic[str(d)]["ligands"][ligand]["senderCpm"])
                for d in CALLUS_INTACT
                if str(d) in callus and str(d) in ischemic
            ]
            perfusion[ligand] = all(a > b for a, b in pairs) if len(pairs) == len(CALLUS_INTACT) else None
        metrics["settings"][label] = {"threshold": threshold, "collapseC1q": collapse}
        metrics["digit"][label] = digit
        metrics["callus"][label] = {"intact": callus, "ischemic": ischemic}
        metrics["perfusion"][label] = perfusion

    for ligand in ROUTES:
        plan = history["history"][ligand]["plan"]
        observed = {
            "digit": study_verdict(metrics["digit"]["primary"], ligand),
            "callus": study_verdict(metrics["callus"]["primary"]["intact"], ligand),
            "axolotl": None,
            "perfusion": metrics["perfusion"]["primary"][ligand],
        }
        metrics["checks"][ligand] = {
            "observed": observed,
            "predicted": {k: plan[k] for k in observed},
            "correct": {k: (None if v is None else plan[k] == v) for k, v in observed.items()},
        }

    config = {
        "sources": SOURCES,
        "macrophageMarkers": MACROPHAGE,
        "connectiveMarkers": CONNECTIVE,
        "routes": ROUTES,
        "minCounts": MIN_COUNTS,
        "minPopulation": MIN_POPULATION,
        "minPositive": MIN_POSITIVE,
        "enrichment": ENRICHMENT,
        "receptorFraction": RECEPTOR_FRACTION,
    }

    if "--record" in sys.argv:

        def git(*args):
            return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

        if git("status", "--porcelain"):
            raise ValueError("Commit scoring code before recording")
        out = ROOT / "runs/macrophages" / history["runId"] / git("rev-parse", "--short", "HEAD")
        out.mkdir(parents=True)
        for key, obj in {
            "config": config,
            "history": history,
            "metrics": metrics,
            "manifest": {
                "commit": git("rev-parse", "HEAD"),
                "seed": None,
                "runId": history["runId"],
                "sources": sources,
            },
        }.items():
            (out / (key + ".json")).write_text(json.dumps(obj, indent=2) + "\n")
        print(out)
    elif (DOC / "metrics.json").exists() and metrics != json.loads((DOC / "metrics.json").read_text()):
        raise ValueError("Archive differs from replay")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
