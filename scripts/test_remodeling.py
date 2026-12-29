import gzip
import unittest

from remodeling import GROUPS, change, classify, integration, mouse, score, source, spread


class Remodeling(unittest.TestCase):
    def test_change(self):
        self.assertEqual(change([[1, 1, 1], [3, 3, 200]], 1), 1)
        self.assertEqual(classify(-0.49), "unresolved")
        self.assertEqual(classify(0.5), "higher")
        self.assertEqual(classify(-1), "lower")

    def test_incomplete(self):
        with self.assertRaises(ValueError):
            integration(b"Radius;;;;;\nu1;1;0;0;0;1")
        with self.assertRaises(ValueError):
            mouse(gzip.compress(b"Gene\tID\tReg_0h_A\nAcp5\tid\t-1"), "Reg")

    def test_totals(self):
        rows = [
            bone + ";;;;;\n" + "\n".join(f"{g}{i};1;1;0;1;2" for g in "uvz" for i in range(1, 7))
            for bone in ("Radius", "Ulna")
        ]
        result = integration("\n".join(rows).encode())
        self.assertEqual(result["reported"]["z"], [2] * 6)
        self.assertEqual(result["recounted"]["z"], [3] * 6)
        self.assertEqual(len(result["discrepancies"]), 36)


def matrix(u=(1, 1, 1, 1, 1, 1), v=(2, 2, 2, 2, 2, 2), z=(3, 3, 3, 3, 3, 3)):
    rows = []
    for bone in ("Radius", "Ulna"):
        rows.append(bone + ";;;;;")
        for letter, values in (("u", u), ("v", v), ("z", z)):
            for index, total in enumerate(values, start=1):
                components = [1] * total + [0] * (4 - total)
                rows.append(f"{letter}{index};" + ";".join(map(str, components)) + f";{total}")
    return "\n".join(rows).encode()


GENES = ("Mmp9", "Tgfb1", "Ctsk", "Acp5", "Dcstamp", "Runx2", "Sp7", "Bglap")
TIMES = ("0h", "3d", "7d", "14d")


def counts(group, baseline=(1, 1, 1), late=(8, 8, 8), times=TIMES):
    header = ["Gene", "ID"]
    for time in times:
        header += [f"{group}_{time}_{i}" for i in range(len(baseline if time == "0h" else late))]
    rows = ["\t".join(header), "\t".join(["Filler", "id"] + ["1000"] * (len(header) - 2))]
    for gene in GENES:
        values = []
        for time in times:
            values += [str(x) for x in (baseline if time == "0h" else late)]
        rows.append("\t".join([gene, "id"] + values))
    return gzip.compress(("\n".join(rows)).encode())


class Spread(unittest.TestCase):
    def test_reports_n_and_range(self):
        self.assertEqual(spread([1, 3])["n"], 2)
        self.assertEqual(spread([1, 3])["mean"], 2)
        self.assertEqual((spread([1, 3])["min"], spread([1, 3])["max"]), (1, 3))

    def test_single_observation_has_no_deviation(self):
        self.assertIsNone(spread([2])["sd"])


class Integration(unittest.TestCase):
    def test_score_row_before_a_bone_header_is_rejected(self):
        with self.assertRaises(ValueError):
            integration(b"u1;1;0;0;0;1\nRadius;;;;;")

    def test_group_labels_travel_with_the_data(self):
        self.assertEqual(integration(matrix())["groups"], GROUPS)


class Score(unittest.TestCase):
    def history(self, **plan):
        full = {"axNew": True, "mouseNew": True, "mouseWithoutMacrophages": False, "axWorseJoin": True}
        full.update(plan)
        full.update({gene: "higher" for gene in ("Mmp9", "Tgfb1", "Ctsk", "Acp5", "Dcstamp", "Runx2", "Sp7", "Bglap")})
        return {"only": {"plan": full}}

    def scored(self, **kwargs):
        ax = integration(matrix(**kwargs))
        reg = mouse(counts("Reg"), "Reg")
        nr = mouse(counts("NR", late=(2, 2, 2)), "NR")
        return score(self.history(), ax, reg, nr)

    def test_worse_joining_is_computed_not_assumed(self):
        self.assertTrue(self.scored()["anatomy"]["axWorseJoin"])

    def test_a_reversed_contrast_flips_the_computed_endpoint(self):
        self.assertFalse(self.scored(v=(3, 3, 3, 3, 3, 3), z=(2, 2, 2, 2, 2, 2))["anatomy"]["axWorseJoin"])

    def test_a_contrast_that_changes_sign_between_readings_is_refused(self):
        with self.assertRaises(ValueError):
            self.scored(v=(3, 3, 3, 3, 3, 3), z=(3, 3, 3, 3, 3, 3))

    def test_the_untreated_arm_is_reported_alongside_the_treated_one(self):
        result = self.scored()
        self.assertEqual(len(result["procedureDifference"]), 2)
        self.assertAlmostEqual(result["procedureDifference"][0], 1.0)

    def test_every_group_carries_its_own_count(self):
        self.assertEqual(self.scored()["groupSpread"]["reported"]["u"]["n"], 6)

    def test_an_unresolved_marker_scores_as_neither_right_nor_wrong(self):
        reg = mouse(counts("Reg", late=(1, 1, 1)), "Reg")
        nr = mouse(counts("NR", late=(1, 1, 1)), "NR")
        checks = score(self.history(), integration(matrix()), reg, nr)["checks"]["only"]
        self.assertIsNone(checks["expression"]["Acp5"])


class Sources(unittest.TestCase):
    def test_a_changed_source_is_refused(self):
        with self.assertRaises(ValueError):
            source("axcsv", _Cache(b"not the published table"))

    def test_a_duplicated_gene_is_refused(self):
        duplicated = gzip.compress(
            gzip.decompress(counts("Reg")) + b"\nAcp5\tid" + b"\t1" * 12
        )
        with self.assertRaises(ValueError):
            mouse(duplicated, "Reg")

    def test_too_few_libraries_is_refused(self):
        with self.assertRaises(ValueError):
            mouse(counts("Reg", baseline=(1,), late=(2,)), "Reg")


class _Cache:
    def __init__(self, payload):
        self.payload = payload

    def __truediv__(self, _name):
        return self

    def read_bytes(self):
        return self.payload


if __name__ == "__main__":
    unittest.main()
