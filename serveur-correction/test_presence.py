"""Tests de presence.py (sans Google ni IA) : python -m unittest test_presence"""
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

import requests

import presence as p

# Même réservation dans un autre processus (une autre instance), qui attend d'être arrêté.
AUTRE = "import sys, presence as p; print(p.reserver_numero('M', sys.argv[1])[0], flush=True); sys.stdin.read()"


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


class Numeros(unittest.TestCase):
    def test_premier_numero_libre_et_libere_apres_un_arret_brutal(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
            autres = [subprocess.Popen([sys.executable, "-c", AUTRE, d], cwd=p.ICI, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(1)]
            try:
                self.assertEqual(autres[0].stdout.readline().strip(), "1")
                n, fd = p.reserver_numero("M", d)
                self.assertEqual(n, 2)
                self.assertEqual(p.reserver_numero("N", d)[0], 1)  # autre machine : sa propre numérotation
            finally:
                autres[0].kill()  # sans nettoyage, comme un plantage
                autres[0].communicate()
            self.assertEqual(p.reserver_numero("M", d)[0], 1)
            p.os.close(fd)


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
        self.assertIn("L'IA", p.decrire_erreur(RuntimeError("rétroaction IAG reportée : Qwen injoignable")))

    def test_ia_lente_pendant_une_correction(self):
        with mock.patch.object(p.requests, "get", side_effect=requests.ReadTimeout):
            self.assertTrue(p.ia_repond("http://x", occupee=True))
            self.assertFalse(p.ia_repond("http://x", occupee=False))
        with mock.patch.object(p.requests, "get", side_effect=requests.ConnectionError):
            self.assertFalse(p.ia_repond("http://x", occupee=True))


class SignesDeVie(unittest.TestCase):
    def setUp(self):
        self.dossier = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.dossier.cleanup)
        ia = mock.patch.object(p, "ia_repond", return_value=True)
        ia.start()
        self.addCleanup(ia.stop)
        self.base = FausseBase()
        self.instance = p.Presence(self.base, "http://x", 1, self.dossier.name)
        self.addCleanup(lambda: p.os.close(self.instance._verrou_numero))

    def test_ecritures_du_demarrage_a_l_arret(self):
        self.instance.demarrer()
        self.assertEqual(self.base.attendre(1), 1)
        self.instance.commence("r05_cible")
        self.instance.corrige("r05_cible")
        time.sleep(0.3)
        self.assertEqual(len(self.base.ecrits), 1)  # une correction n'écrit rien
        self.base.demander("demande-1")
        self.base.demander("demande-1")  # même demande relue : une seule réponse
        self.assertEqual(self.base.attendre(2), 2)
        champs = self.base.ecrits[-1][1]
        self.assertEqual((champs["demande"], champs["enCours"], champs["corrections"], champs["ia"], champs["arret"]),
                         ("demande-1", ["r05_cible"], 1, True, False))
        self.instance.arreter()
        champs = self.base.ecrits[-1][1]
        self.assertEqual((len(self.base.ecrits), champs["arret"], champs["enCours"]), (3, True, []))

    def test_firestore_en_panne_puis_revenu(self):
        self.base.en_panne = True
        with mock.patch.object(p, "REPRISE", 0.2), self.assertLogs("correcteur", "WARNING"):
            self.instance.demarrer()
            time.sleep(5.5)
            self.base.en_panne = False
            self.assertEqual(self.base.attendre(1), 1)
            self.instance.arreter()


if __name__ == "__main__":
    unittest.main()
