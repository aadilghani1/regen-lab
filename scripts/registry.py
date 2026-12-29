"""Tie a scorer's pinned sources to their entries in the dataset registry."""

import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "data/registry.toml"


def entries():
    with REGISTRY.open("rb") as handle:
        return {entry["id"]: entry for entry in tomllib.load(handle)["dataset"]}


def linked(sources, identifiers, registry=None):
    known = entries() if registry is None else registry
    missing = sorted(set(sources) - set(identifiers))
    if missing:
        raise ValueError(f"Sources with no registry id: {', '.join(missing)}")
    linkage = {}
    for name in sorted(sources):
        url, digest = sources[name]
        identifier = identifiers[name]
        entry = known.get(identifier)
        if entry is None:
            raise ValueError(f"Source is not in the registry: {identifier}")
        if entry["sha256"] != digest:
            raise ValueError(f"Registry digest differs from the scorer's: {identifier}")
        if entry["source_url"] != url:
            raise ValueError(f"Registry url differs from the scorer's: {identifier}")
        linkage[name] = {"dataset": identifier, "sha256": digest}
    return linkage
