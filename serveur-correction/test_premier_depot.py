"""Date de la première remise (correcteur.py, premier_depot) : python -m unittest test_premier_depot"""
import unittest
from datetime import datetime, timezone

import correcteur as c

T1, T2, T3 = (datetime(2027, 2, j, tzinfo=timezone.utc) for j in (1, 2, 3))


class PremierDepot(unittest.TestCase):
    def test_premiere_remise(self):
        self.assertEqual(c.premier_depot({}, T1), T1)

    def test_ne_change_plus(self):
        self.assertEqual(c.premier_depot({"premierDepotLe": T1, "commitLe": T2}, T3), T1)

    def test_exercice_remis_avant_l_ajout_du_champ(self):
        self.assertEqual(c.premier_depot({"commitLe": T2}, T3), T2)

    def test_date_inconnue(self):
        self.assertIsNone(c.premier_depot({}, None))


if __name__ == "__main__":
    unittest.main()
