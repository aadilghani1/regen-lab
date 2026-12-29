import unittest
from remodeling import change, classify, integration, mouse
import gzip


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


if __name__ == "__main__":
    unittest.main()
