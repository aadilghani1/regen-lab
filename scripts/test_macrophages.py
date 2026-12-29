import unittest

from macrophages import evaluate, populations, study_verdict

NAMES = {
    1: "C1qa",
    2: "C1qb",
    3: "Csf1r",
    4: "Col1a1",
    5: "Col1a2",
    6: "Tgfb1",
    7: "Tgfbr1",
    8: "Tgfbr2",
    9: "Igf1",
    10: "Igf1r",
    11: "Pdgfb",
    12: "Pdgfrb",
}


def population(count, genes, start):
    return {start + i: dict(genes) for i in range(count)}


class Populations(unittest.TestCase):
    def test_two_marker_split(self):
        cells = {1: {1: 1, 2: 1}, 2: {4: 1, 5: 1}, 3: {1: 1, 2: 1, 4: 1, 5: 1}, 4: {1: 1}}
        macrophage, connective, doublet = populations(cells, NAMES, 2, False)
        self.assertEqual((macrophage, connective, doublet), ([1], [2], [3]))

    def test_three_marker_threshold_is_stricter(self):
        cells = {1: {1: 1, 2: 1}}
        self.assertEqual(populations(cells, NAMES, 2, False)[0], [1])
        self.assertEqual(populations(cells, NAMES, 3, False)[0], [])

    def test_c1q_collapse_removes_family_bias(self):
        cells = {1: {1: 1, 2: 1}}
        self.assertEqual(populations(cells, NAMES, 2, False)[0], [1])
        self.assertEqual(populations(cells, NAMES, 2, True)[0], [])


class Evaluate(unittest.TestCase):
    def build(self, sender_ligand, other_ligand, receptor_cells, connective_count=25):
        cells = {}
        cells.update(population(25, {1: 1, 2: 1, 6: sender_ligand}, 100))
        for i in range(connective_count):
            genes = {4: 1, 5: 1}
            if i < receptor_cells:
                genes[7] = 1
                genes[8] = 1
            genes[6] = other_ligand
            cells[200 + i] = genes
        totals = dict.fromkeys(cells, 1000)
        return cells, totals

    def test_enrichment_and_receptor_pass(self):
        cells, totals = self.build(10, 1, 25)
        result = evaluate(cells, totals, NAMES, 2, False)
        tgf = result["ligands"]["Tgfb1"]
        self.assertTrue(result["evaluable"])
        self.assertTrue(tgf["sourcePass"])
        self.assertTrue(tgf["receptorPass"])
        self.assertTrue(tgf["pass"])

    def test_insufficient_enrichment_fails(self):
        cells, totals = self.build(10, 9, 25)
        tgf = evaluate(cells, totals, NAMES, 2, False)["ligands"]["Tgfb1"]
        self.assertFalse(tgf["sourcePass"])
        self.assertFalse(tgf["pass"])

    def test_receptor_below_fraction_fails(self):
        cells, totals = self.build(10, 1, 1)
        tgf = evaluate(cells, totals, NAMES, 2, False)["ligands"]["Tgfb1"]
        self.assertTrue(tgf["sourcePass"])
        self.assertFalse(tgf["receptorPass"])
        self.assertFalse(tgf["pass"])

    def test_small_population_is_not_evaluable(self):
        cells, totals = self.build(10, 1, 25, connective_count=5)
        self.assertFalse(evaluate(cells, totals, NAMES, 2, False)["evaluable"])


class Verdict(unittest.TestCase):
    def sample(self, evaluable, passed):
        return {"evaluable": evaluable, "ligands": {"Tgfb1": {"pass": passed}}}

    def test_strict_majority(self):
        samples = {"a": self.sample(True, True), "b": self.sample(True, True), "c": self.sample(True, False)}
        self.assertTrue(study_verdict(samples, "Tgfb1"))

    def test_tie_is_not_a_majority(self):
        samples = {"a": self.sample(True, True), "b": self.sample(True, False)}
        self.assertFalse(study_verdict(samples, "Tgfb1"))

    def test_no_evaluable_samples_is_unresolved(self):
        samples = {"a": self.sample(False, True)}
        self.assertIsNone(study_verdict(samples, "Tgfb1"))


if __name__ == "__main__":
    unittest.main()
