"""Tests de presence.py (sans Google ni IA) : python -m unittest test_presence"""
import subprocess
import sys
import tempfile
import time
import unittest
from datetime import timedelta
from unittest import mock

import requests

import presence as p

# Un correcteur dans un autre processus, qui attend d'être arrêté.
AUTRE = "import sys, presence as p; p.DOSSIER_ETAT = sys.argv[1]; c = p.Presence(); print(1, flush=True); sys.stdin.read()"


class Document:
    def __init__(self, existe=True, **champs):
        self.exists, self._champs = existe, champs

    def get(self, cle):
        return self._champs.get(cle)


class FausseBase:
    """Garde les écritures; « demander » joue le rôle de la page du site."""
    def __init__(self):
        self.ecrits, self.rappel, self.en_panne = [], None, False

    def document(self, chemin):
        base = self

        class Ref:
            def set(self, champs, timeout):
                if base.en_panne:
                    raise RuntimeError("Firestore injoignable")
                base.ecrits.append((chemin, champs))

            def on_snapshot(self, rappel):
                base.rappel = rappel
                rappel([Document(existe=False)], None, None)
                return mock.Mock(is_active=True)
        return Ref()

    def demander(self, identifiant):
        self.rappel([Document(id=identifiant)], None, None)

    def attendre(self, n, secondes=8):
        fin = time.monotonic() + secondes
        while len(self.ecrits) < n and time.monotonic() < fin:
            time.sleep(0.02)
        return len(self.ecrits)


class Dossier(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(d.cleanup)
        self.dossier = d.name
        m = mock.patch.object(p, "DOSSIER_ETAT", d.name)
        m.start()
        self.addCleanup(m.stop)


class EtatLocal(Dossier):
    def test_un_seul_correcteur_et_verrou_libere_apres_un_arret_brutal(self):
        self.assertFalse(p.correcteur_vivant())
        autre = subprocess.Popen([sys.executable, "-c", AUTRE, self.dossier], cwd=p.ICI, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        try:
            self.assertEqual(autre.stdout.readline().strip(), "1")
            self.assertTrue(p.correcteur_vivant())
            self.assertRaises(RuntimeError, p.Presence)
        finally:
            autre.kill()  # sans nettoyage, comme un plantage
            autre.communicate()
        self.assertFalse(p.correcteur_vivant())

    def test_ce_que_l_agent_lit(self):
        c = p.Presence()
        self.addCleanup(lambda: p.os.close(c._fichier_verrou))
        self.assertEqual(p.lire_correcteur()["etat"], "demarrage")
        c.pret()
        c.commence("r05_cible")
        self.assertEqual((p.lire_correcteur()["etat"], p.lire_correcteur()["enCours"]), ("pret", ["r05_cible"]))
        c.corrige("r05_cible")
        c.erreur(RuntimeError("GitHub 404 pour /repos/org/exercices-jdupont"))
        c.libre()
        lu = p.lire_correcteur()
        self.assertEqual((lu["enCours"], lu["corrections"], lu["derniereCorrection"]["exercice"]), ([], 1, "r05_cible"))
        self.assertNotIn("jdupont", str(lu))


class Version(unittest.TestCase):
    def test_commit_et_date(self):
        with mock.patch.object(p, "_git", return_value="5284877 2026-12-30T14:36:00-05:00"):
            v = p.version_code()
        self.assertEqual((v["version"], v["versionLe"].isoformat()), ("5284877", "2026-12-30T14:36:00-05:00"))

    def test_sans_depot(self):
        with mock.patch.object(p, "_git", return_value=""):
            v = p.version_code()
        self.assertRegex(v["version"], "^[0-9a-f]{6}$")
        self.assertIsNone(v["versionLe"])


class Textes(unittest.TestCase):
    def test_nom_machine(self):
        with mock.patch.dict(p.os.environ, {"NOM_SERVEUR": " Labo A/2__x "}):
            self.assertEqual(p.nom_machine(), "Labo-A-2-x")

    def test_erreur_sans_depot(self):
        for e in (RuntimeError("GitHub 404 pour https://api.github.com/repos/org/exercices-jdupont"),
                  RuntimeError("GitHub injoignable : /repos/org/exercices-jdupont"),
                  ValueError("exercices-jdupont")):
            self.assertNotIn("jdupont", p.decrire_erreur(e))
        self.assertIn("404", p.decrire_erreur(RuntimeError("GitHub 404 pour x")))
        self.assertEqual(p.decrire_erreur(ValueError("jdupont")), "Erreur ValueError.")
        try:
            with tempfile.TemporaryDirectory() as dossier:
                p.ecrire_json(p.os.path.join(dossier, "x.json"), {"a": {1, 2}})
        except TypeError as e:
            self.assertRegex(p.decrire_erreur(e), r"^Erreur TypeError \(presence\.py, ligne \d+\)\.$")
        self.assertIn("L'IA", p.decrire_erreur(RuntimeError("rétroaction IAG reportée : Qwen injoignable")))

    def test_ia_lente_pendant_une_correction(self):
        with mock.patch.object(p.requests, "get", side_effect=requests.ReadTimeout):
            self.assertTrue(p.ia_repond("http://x", occupee=True))
            self.assertFalse(p.ia_repond("http://x", occupee=False))
        with mock.patch.object(p.requests, "get", side_effect=requests.ConnectionError):
            self.assertFalse(p.ia_repond("http://x", occupee=True))


class Essai(p.SignesDeVie):
    exercices = []

    def _etat(self):
        return {"enCours": list(self.exercices)}


class SignesDeVie(unittest.TestCase):
    def setUp(self):
        for nom, valeur in (("ia_repond", mock.Mock(return_value=True)), ("ESPACEMENT", 0.05), ("SONDE", 0.1)):
            m = mock.patch.object(p, nom, valeur)
            m.start()
            self.addCleanup(m.stop)
        self.base = FausseBase()
        self.signes = Essai(self.base, "serveursCorrection/M", "http://x")

    def test_du_demarrage_a_l_arret(self):
        self.signes.demarrer()
        self.assertEqual(self.base.attendre(1), 1)
        self.signes.exercices = ["r05_cible"]
        time.sleep(0.3)
        self.assertEqual(len(self.base.ecrits), 1)  # personne ne regarde : une correction n'écrit rien
        self.signes.arreter()
        chemin, champs = self.base.ecrits[-1]
        self.assertEqual((len(self.base.ecrits), chemin, champs["arret"], champs["ia"]), (2, "serveursCorrection/M", True, None))

    def test_en_direct_pendant_que_la_page_est_ouverte(self):
        self.signes.demarrer()
        self.assertEqual(self.base.attendre(1), 1)
        self.base.demander("demande-1")
        self.assertEqual(self.base.attendre(2), 2)
        self.base.demander("demande-1")  # même demande relue : une seule réponse
        self.assertEqual(self.base.ecrits[-1][1]["demande"], "demande-1")
        self.signes.exercices = ["r05_cible"]
        self.assertEqual(self.base.attendre(3, 1), 3)
        self.assertEqual(self.base.ecrits[-1][1]["enCours"], ["r05_cible"])
        p.ia_repond.return_value = False
        self.assertEqual(self.base.attendre(4, 1), 4)
        time.sleep(0.4)
        self.assertEqual((len(self.base.ecrits), self.base.ecrits[-1][1]["ia"]), (4, False))  # rien n'a changé depuis
        self.signes._direct_jusqua = 0  # page fermée : la demande n'est plus renouvelée
        time.sleep(0.2)
        self.signes.exercices = []
        time.sleep(0.3)
        self.assertEqual(len(self.base.ecrits), 4)
        self.signes.arreter()

    def test_vieille_demande_relue_au_demarrage(self):
        self.signes._demande_recue([Document(id="d", le=p.maintenant() - timedelta(days=2))])
        self.assertFalse(self.signes.en_direct())
        self.signes._demande_recue([Document(id="e", le=p.maintenant())])
        self.assertTrue(self.signes.en_direct())

    def test_firestore_en_panne_puis_revenu(self):
        self.base.en_panne = True
        with mock.patch.object(p, "REPRISE", 0.2):
            self.signes.demarrer()
            time.sleep(5.5)
            self.base.en_panne = False
            self.assertEqual(self.base.attendre(1), 1)
            self.signes.arreter()


if __name__ == "__main__":
    unittest.main()
