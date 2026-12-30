"""Tests de github_app.py et de son usage par correcteur.py (GitHub simulé) : python -m unittest test_github_app"""
import base64
import json
import time
import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest import mock

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

import correcteur as c
import github_app as g

CLE = rsa.generate_private_key(public_exponent=65537, key_size=2048)
PEM = CLE.private_bytes(  # même format que le fichier .pem de GitHub (PKCS#1)
    serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL, serialization.NoEncryption()).decode()


class Reponse:
    def __init__(self, statut=200, corps=None, texte=""):
        self.status_code, self.ok, self._corps, self.text = statut, statut < 400, corps, texte

    def json(self):
        return self._corps


class FauxGithub:
    """Deux organisations avec l'application (orga, orgb), une sans (orgx)."""
    def __init__(self):
        self.installations = {"orga": 1, "orgb": 2}
        self.duree = 3600
        self.appels = []
        self.lectures = []  # (chemin, jeton)

    def request(self, methode, url, headers, timeout, **options):
        chemin = url.removeprefix(g.API)
        self.appels.append(f"{methode} {chemin}")
        if chemin.endswith("/installation"):
            i = self.installations.get(chemin.split("/")[2].lower())
            return Reponse(200, {"id": i}) if i else Reponse(404)
        if chemin.endswith("/access_tokens"):
            i = int(chemin.split("/")[3])
            if i not in self.installations.values():
                return Reponse(404)
            assert options["json"] == {"permissions": {"contents": "read", "metadata": "read"}}
            fin = datetime.now(timezone.utc) + timedelta(seconds=self.duree)
            return Reponse(201, {"token": f"jeton-{i}", "expires_at": fin.strftime("%Y-%m-%dT%H:%M:%SZ")})
        if chemin.startswith("/app/installations"):
            return Reponse(200, [{"account": {"login": n}} for n in self.installations])
        raise AssertionError(chemin)

    def get(self, url, headers, timeout, params=None):
        chemin = url.removeprefix(g.API)
        self.lectures.append((chemin, headers["Authorization"].removeprefix("Bearer ")))
        if "/contents/" in chemin:
            return Reponse(200, texte="print(1)")
        return Reponse(200, {"template_repository": {"full_name": "orgx/gabarit"}})


class Base(unittest.TestCase):
    def setUp(self):
        self.github = FauxGithub()
        for nom in ("request", "get"):
            p = mock.patch.object(g.requests, nom, getattr(self.github, nom))
            p.start()
            self.addCleanup(p.stop)
        self.app = g.GithubApp(PEM)


class TestApp(Base):
    def test_preuve_signee(self):
        entete, corps, signature = self.app.preuve().split(".")
        lire = lambda x: base64.urlsafe_b64decode(x + "=" * (-len(x) % 4))
        CLE.public_key().verify(lire(signature), f"{entete}.{corps}".encode(), padding.PKCS1v15(), hashes.SHA256())
        d = json.loads(lire(corps))
        self.assertEqual(d["iss"], g.CLIENT_ID)
        self.assertLessEqual(d["exp"] - time.time(), 600)  # limite de GitHub
        self.assertEqual(json.loads(lire(entete))["alg"], "RS256")

    def test_un_jeton_par_organisation_garde_en_memoire(self):
        self.assertEqual(self.app.jeton("OrgA/un"), "jeton-1")
        self.assertEqual(self.app.jeton("orgb/deux"), "jeton-2")
        self.assertEqual(self.app.jeton("orga/trois"), "jeton-1")
        self.assertEqual(len(self.github.appels), 4)

    def test_jeton_expire_remplace(self):
        self.github.duree = 200  # sous la marge de 5 minutes
        self.app.jeton("orga/un")
        self.app.jeton("orga/un")
        self.assertEqual(sum("access_tokens" in a for a in self.github.appels), 2)

    def test_application_reinstallee(self):
        self.github.duree = 200
        self.app.jeton("orga/un")
        self.github.installations["orga"] = 9
        self.assertEqual(self.app.jeton("orga/un"), "jeton-9")

    def test_non_installee(self):
        self.assertIsNone(self.app.jeton("orgx/un"))
        self.assertEqual(self.app.organisations(), ["orga", "orgb"])

    def test_cle_refusee_sans_nom_de_depot(self):
        with mock.patch.object(g.requests, "request", lambda *a, **k: Reponse(401)):
            with self.assertRaises(g.ErreurApp) as e:
                self.app.jeton("orga/nom-etudiant")
        self.assertNotIn("nom-etudiant", str(e.exception))


class TestCorrecteur(Base):
    def cfg(self):
        return SimpleNamespace(github_app=self.app)

    def test_lecture_dans_deux_organisations(self):
        for depot in ("orga/x", "orgb/y"):
            self.assertEqual(c.lire_fichier_github(self.cfg(), depot, "R02/a.py", "abc"), "print(1)")
        self.assertEqual([j for _, j in self.github.lectures], ["jeton-1", "jeton-2"])

    def test_aucun_acces_reporte_le_message(self):
        with self.assertRaises(c.Temporaire):
            c.jeton_depot(self.cfg(), "orgx/x")
        with mock.patch.object(g.requests, "request", lambda *a, **k: Reponse(500)):
            with self.assertRaises(c.Temporaire):
                c.jeton_depot(self.cfg(), "orga/x")

    def test_gabarit_dans_une_autre_organisation(self):
        correcteur = object.__new__(c.Correcteur)
        correcteur.cfg = self.cfg()
        correcteur._gabarits, correcteur._fichiers_depart = {}, {}
        self.assertEqual(correcteur.fichier_depart("orga/x", "R02/a.py"), "print(1)")
        self.assertEqual(self.github.lectures[-1], ("/repos/orgx/gabarit/contents/R02/a.py", "jeton-1"))


class TestConfig(unittest.TestCase):
    def config(self, secrets):
        def lire(_projet, nom):
            if nom not in secrets:
                raise SystemExit(f"Accès refusé au secret {nom} (rôle manquant) : détail")
            return secrets[nom]
        with mock.patch.object(c, "lire_secret", lire), mock.patch.dict(c.os.environ, {}, clear=True):
            return c.Config()

    def test_cle_requise_et_lisible(self):
        autre = {"CORRECTEUR_GITHUB_TOKEN_SOLUTIONS": "s"}
        self.assertIsNotNone(self.config({**autre, "GITHUB_APP_CLE": PEM}).github_app)
        for cle, message in ((None, "GITHUB_APP_CLE"), ("", "introuvable"), ("pas une clé", "illisible")):
            with self.assertRaisesRegex(SystemExit, message):
                self.config(autre if cle is None else {**autre, "GITHUB_APP_CLE": cle})


if __name__ == "__main__":
    unittest.main()
