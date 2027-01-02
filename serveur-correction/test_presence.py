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


class FauxSite:
    """Garde les états reçus; « demander » joue le rôle de la page du site."""
    def __init__(self):
        self.recus, self.reveil, self.en_panne, self.sourd = [], None, False, False
        self.demande = None

    def etat(self, machine, etat, abonner):
        if self.en_panne:
            raise RuntimeError("Site injoignable")
        self.recus.append((machine, etat, abonner))
        return {"consigne": None, "maj": None, "demande": self.demande}

    def ecouter_reveils(self, machine, rappel):
        if self.sourd:
            raise RuntimeError("file absente")
        self.reveil = rappel
        return mock.Mock(done=lambda: False)

    def demander(self, age=0):
        self.demande = {"id": "d", "le": (p.maintenant() - timedelta(seconds=age)).isoformat()}
        self.reveil()

    def attendre(self, n, secondes=8):
        fin = time.monotonic() + secondes
        while len(self.recus) < n and time.monotonic() < fin:
            time.sleep(0.02)
        return len(self.recus)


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
        self.assertEqual(p.decrire_erreur(RuntimeError("Site injoignable (500)")), "Site injoignable (500). La correction sera reprise automatiquement.")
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
        self.site = FauxSite()
        self.signes = Essai(self.site, "M", "http://x")

    def test_du_demarrage_a_l_arret(self):
        self.signes.demarrer()
        self.assertEqual(self.site.attendre(1), 1)
        self.assertTrue(self.site.recus[0][2])  # premier envoi : le site crée l'abonnement
        self.signes.exercices = ["r05_cible"]
        time.sleep(0.3)
        self.assertEqual(len(self.site.recus), 1)  # personne ne regarde : une correction n'envoie rien
        self.signes.arreter()
        machine, etat, _ = self.site.recus[-1]
        self.assertEqual((len(self.site.recus), machine, etat["arret"], etat["ia"]), (2, "M", True, None))

    def test_en_direct_pendant_que_la_page_est_ouverte(self):
        self.signes.demarrer()
        self.assertEqual(self.site.attendre(1), 1)
        time.sleep(0.1)
        self.site.demander()
        self.assertEqual(self.site.attendre(2), 2)
        self.signes.exercices = ["r05_cible"]
        self.assertEqual(self.site.attendre(3, 1), 3)
        self.assertEqual(self.site.recus[-1][1]["enCours"], ["r05_cible"])
        p.ia_repond.return_value = False
        self.assertEqual(self.site.attendre(4, 1), 4)
        time.sleep(0.4)
        self.assertEqual((len(self.site.recus), self.site.recus[-1][1]["ia"]), (4, False))  # rien n'a changé depuis
        self.signes._direct_jusqua = 0  # page fermée ou en pause : la demande n'est plus renouvelée
        time.sleep(0.2)
        self.signes.exercices = []
        time.sleep(0.3)
        self.assertEqual(len(self.site.recus), 4)
        self.signes.arreter()

    def test_vieille_demande_relue_au_demarrage(self):
        self.signes._signaler()
        self.assertFalse(self.signes.en_direct())
        for age, direct in ((2 * 86400, False), (1, True), (p.DIRECT + 1, False)):
            self.site.demande = {"id": "d", "le": (p.maintenant() - timedelta(seconds=age)).isoformat()}
            self.signes._signaler()
            self.assertEqual(self.signes.en_direct(), direct, age)

    def test_site_en_panne_puis_revenu(self):
        self.site.en_panne = True
        with mock.patch.object(p, "REPRISE", 0.2):
            self.signes.demarrer()
            time.sleep(0.5)
            self.site.en_panne = False
            self.assertEqual(self.site.attendre(1), 1)
            self.signes.arreter()

    def test_sans_file_de_reveil_les_consignes_sont_redemandees(self):
        self.site.sourd = True
        with mock.patch.object(p, "REPRISE", 0.2):
            self.signes.demarrer()
            self.assertEqual(self.site.attendre(3, 2), 3)
            self.site.sourd = False  # la file revient : plus d'appels inutiles
            time.sleep(0.5)
            n = len(self.site.recus)
            time.sleep(0.6)
            self.assertEqual(len(self.site.recus), n)
            self.signes.arreter()


if __name__ == "__main__":
    unittest.main()
