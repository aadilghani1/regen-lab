"""Recompute the frozen contrasts from the original public source files."""

import csv
import gzip
import hashlib
import io
import json
import math
import statistics
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs/experiments/remodeling"
GEO = "https://ftp.ncbi.nlm.nih.gov/geo/series/"
SOURCES = {
    "axcsv": (
        "https://cdn.elifesciences.org/articles/79966/elife-79966-fig4-data1-v2.csv",
        "a8bf93630cbcd6fcdc71fce66e61438afc8d0b4bad46b7c59f5ef875adbf5574",
    ),
    "c1": (
        GEO + "GSE130nnn/GSE130438/suppl/GSE130438_ExpectCounts_Raw.txt.gz",
        "d5074ef8bc959e0bf3c4e0f6701bb37121ca463df2a69747fbaace296598c780",
    ),
    "c2": (
        GEO + "GSE279nnn/GSE279540/suppl/GSE279540_Mouse_digit_ExpectCounts_.txt.gz",
        "c75ecd77b321f2638154dd979dfa11d3bb931e18d4f55b659d16155b98716dff",
    ),
}
DAYS = {"Mmp9": 3, "Tgfb1": 3, "Ctsk": 7, "Acp5": 7, "Dcstamp": 7, "Runx2": 14, "Sp7": 14, "Bglap": 14}
OBSERVED = {"axNew": True, "mouseNew": True, "mouseWithoutMacrophages": False}
GROUPS = {"u": "Untreated", "v": "Vehicle control", "z": "Reduced resorption (zoledronate)"}
INTEGRATION_DAY = 45
PLATFORMS = {"c1": "Illumina HiSeq 2500 (GPL17021)", "c2": "Illumina HiSeq 4000 (GPL21103)"}
DATASETS = {"axcsv": "remodeling-axcsv", "c1": "remodeling-c1", "c2": "remodeling-c2"}


def source(name, cache):
    url, digest = SOURCES[name]
    raw = (cache / name).read_bytes() if cache else urllib.request.urlopen(url, timeout=90).read()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"Source changed: {name}")
    return raw


def integration(raw):
    scores = {}
    discrepancies = []
    element = None
    for row in csv.reader(io.StringIO(raw.decode("utf-8-sig")), delimiter=";"):
        sample = row[0].strip()
        if sample in ("Radius", "Ulna"):
            element = sample
        elif len(sample) == 2 and sample[0] in "uvz" and sample[1].isdigit():
            if element is None:
                raise ValueError("A score row appeared before any bone header")
            components = list(map(int, row[1:5]))
            total = int(row[5])
            key = (element, sample)
            if key in scores or set(components) - {0, 1} or total not in range(5):
                raise ValueError(key)
            scores[key] = (total, sum(components))
            if total != sum(components):
                discrepancies.append([element, sample, total, sum(components)])
    if len(scores) != 36:
        raise ValueError("Incomplete matrix")

    def group(letter, column):
        return [
            statistics.mean(scores[bone, letter + str(i)][column] for bone in ("Radius", "Ulna")) for i in range(1, 7)
        ]

    return {
        "discrepancies": discrepancies,
        "groups": GROUPS,
        "day": INTEGRATION_DAY,
        **{label: {key: group(key, col) for key in "uvz"} for col, label in enumerate(["reported", "recounted"])},
    }


def mouse(raw, group):
    rows = csv.reader(io.StringIO(gzip.decompress(raw).decode()), delimiter="\t")
    names = next(rows)[2:]
    totals = [0.0] * len(names)
    counts = {}
    for symbol, _, *fields in rows:
        values = list(map(float, fields))
        if len(values) != len(names) or any(x < 0 or not math.isfinite(x) for x in values):
            raise ValueError(symbol)
        totals = [a + b for a, b in zip(totals, values, strict=True)]
        if symbol in DAYS:
            if symbol in counts:
                raise ValueError("Ambiguous gene " + symbol)
            counts[symbol] = values

    def samples(gene, time):
        values = [
            value * 1e6 / total
            for name, value, total in zip(names, counts[gene], totals, strict=True)
            if name.startswith(group + "_" + time + "_")
        ]
        if len(values) < 3:
            raise ValueError((gene, time))
        return values

    return {gene: [samples(gene, "0h"), samples(gene, str(day) + "d")] for gene, day in DAYS.items()}


def libraries(raw, group):
    names = next(csv.reader(io.StringIO(gzip.decompress(raw).decode()), delimiter="\t"))[2:]
    found = {}
    for time in sorted({str(day) + "d" for day in DAYS.values()} | {"0h"}):
        prefix = group + "_" + time + "_"
        tagged = [name[len(prefix) :] for name in names if name.startswith(prefix)]
        digits = sorted({".".join(tag.split(".")[:2]) for tag in tagged})
        found[time] = {
            "libraries": len(tagged),
            "digits": digits,
            "animals": sorted({digit.split("_")[0] for digit in digits}),
        }
    return found


def change(pair, offset):
    base, late = map(statistics.median, pair)
    return math.log2((late + offset) / (base + offset))


def floored(pair, other):
    return min(statistics.median(values) for values in [*pair, *other]) == 0


def classify(delta):
    return "unresolved" if abs(delta) < 0.5 else "higher" if delta > 0 else "lower"


def spread(values):
    return {
        "n": len(values),
        "mean": round(statistics.mean(values), 5),
        "min": min(values),
        "max": max(values),
        "sd": round(statistics.stdev(values), 5) if len(values) > 1 else None,
    }


def score(history, ax, reg, nr):
    joins = [statistics.mean(ax[key]["z"]) - statistics.mean(ax[key]["v"]) for key in ("reported", "recounted")]
    if min(joins) <= 0 <= max(joins):
        raise ValueError("Inconsistent direction")
    procedure = [statistics.mean(ax[key]["v"]) - statistics.mean(ax[key]["u"]) for key in ("reported", "recounted")]
    anatomy = dict(OBSERVED, axWorseJoin=joins[0] > 0)
    markers = {}
    for gene, day in DAYS.items():
        deltas = [change(reg[gene], k) - change(nr[gene], k) for k in (0.5, 1, 2)]
        markers[gene] = {
            "day": day,
            "delta": round(deltas[1], 5),
            "direction": classify(deltas[1]),
            "offsetCheck": [classify(d) for d in deltas],
            "offsetSpread": round(max(deltas) - min(deltas), 5),
            "marginDistance": round(abs(abs(deltas[1]) - 0.5), 5),
            "detectionFloor": floored(reg[gene], nr[gene]),
        }

    def verdicts(plan):
        return {
            "anatomy": {k: plan[k] == v for k, v in anatomy.items()},
            "expression": {
                k: None if m["direction"] == "unresolved" else plan[k] == m["direction"] for k, m in markers.items()
            },
        }

    return {
        "joinDifference": joins,
        "procedureDifference": procedure,
        "groupSpread": {
            reading: {key: spread(ax[reading][key]) for key in "uvz"}
            for reading in ("reported", "recounted")
        },
        "anatomy": anatomy,
        "markers": markers,
        "checks": {key: verdicts(value["plan"]) for key, value in history.items()},
    }


def main():
    cache = Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] != "--record" else None
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from registry import linked

    sources = linked(SOURCES, DATASETS)
    ax = integration(source("axcsv", cache))
    reg = mouse(source("c1", cache), "Reg")
    nr = mouse(source("c2", cache), "NR")
    history = json.loads((DOC / "history.json").read_text())
    metrics = score(history["history"], ax, reg, nr)
    config = {"sources": SOURCES, "days": DAYS, "offsets": [0.5, 1, 2], "margin": 0.5, "phenotypes": OBSERVED}
    if "--record" in sys.argv:

        def git(*args):
            return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

        if git("status", "--porcelain"):
            raise ValueError("Commit scoring code before recording")
        out = ROOT / "runs/remodeling" / history["runId"] / git("rev-parse", "--short", "HEAD")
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
                "discrepancies": ax["discrepancies"],
                "integration": ax,
                "samples": {g: [len(v) for v in reg[g] + nr[g]] for g in DAYS},
                "replication": {
                    "Reg": libraries(source("c1", cache), "Reg"),
                    "NR": libraries(source("c2", cache), "NR"),
                },
            },
        }.items():
            (out / (key + ".json")).write_text(json.dumps(obj, indent=2) + "\n")
        print(out)
    elif (DOC / "metrics.json").exists() and metrics != json.loads((DOC / "metrics.json").read_text()):
        raise ValueError("Archive differs from replay")
    print(json.dumps(metrics))


if __name__ == "__main__":
    main()
