"""Parcours d'une correction (correcteur.py) et appels au site (liaison.py), sans Google, IA ni réseau : python -m unittest test_traiter"""
import unittest
from unittest import mock

import correcteur as c
import liaison as l

CATALOGUE = {"r05_cible": {"rencontre": 5, "notions": [], "enonce": "📁 `r05_cible.py`"}}
IAG = {"statut": "parfait", "lignes": [], "notions": [], "remarque": "Bravo"}
MESSAGE = {"numero": "scellé", "fichier": "r05_cible.py", "code": "print(1)"}


class Traiter(unittest.TestCase):
    def traiter(self, iag=IAG, a_corriger=True, **message):
        k = c.Correcteur.__new__(c.Correcteur)
        k.cfg, k.liaison, k.solutionnaire = mock.Mock(mode_execution="local", image=""), mock.Mock(), mock.Mock()
        k.catalogue, k.rencontres = CATALOGUE, {}
        k.liaison.commencer.return_value = a_corriger
        k.solutionnaire.regles.return_value = None
        k.solutionnaire.solution.return_value = "print(2)"
        with (mock.patch.object(c.ev, "executer_programme", return_value=c.ev.ResultatExecution("ok", "", "")) as self.executer,
              mock.patch.object(c, "demander_qwen", side_effect=[iag]) as self.qwen):
            try:
                k.traiter({**MESSAGE, **message})
            finally:
                self.envois = k.liaison.resultat.call_args_list
        return self.envois[0] if self.envois else None

    def test_resultat_rendu_avec_le_numero_et_le_code(self):
        envoi = self.traiter()
        self.assertEqual(envoi.args, ("scellé",))
        self.assertEqual((envoi.kwargs["code"], envoi.kwargs["statut"], envoi.kwargs["solution"]), ("print(1)", "parfait", "print(2)"))

    def test_consentement_retire_dans_la_file_rien_n_est_analyse(self):
        self.assertIsNone(self.traiter(a_corriger=False))
        self.executer.assert_not_called()
        self.qwen.assert_not_called()

    def test_hors_catalogue(self):
        self.assertEqual(self.traiter(fichier="r05_autre.py").kwargs, {"horsCatalogue": True})
        self.executer.assert_not_called()

    def test_en_erreur_ou_sans_statut_jamais_de_solution(self):
        for iag in ({**IAG, "statut": "erreur"}, None):
            self.assertIsNone(self.traiter(iag=iag).kwargs["solution"])

    def test_qwen_en_panne_rien_n_est_envoye(self):
        with self.assertRaises(c.Temporaire):
            self.traiter(iag=c.Temporaire("Qwen injoignable"))
        self.assertEqual(self.envois, [])


class Appels(unittest.TestCase):
    def appeler(self, *reponses, **champs):
        with mock.patch.dict(l.os.environ, {"URL_SITE_CORRECTION": "http://127.0.0.1:1/x"}):
            lien = l.Liaison()
        lien._session = mock.Mock()
        lien._session.post.side_effect = reponses
        self.post = lien._session.post
        with mock.patch.object(l.time, "sleep"):
            return lien.appeler("commencer", **champs)

    def test_nouvel_essai_apres_une_panne(self):
        ok = mock.Mock(ok=True, json=lambda: {"corriger": True})
        self.assertEqual(self.appeler(l.requests.ConnectionError("http://secret"), mock.Mock(ok=False, status_code=500), ok), {"corriger": True})

    def test_panne_qui_dure_sans_detail_dans_le_message(self):
        with self.assertRaisesRegex(l.SiteInjoignable, r"^Site injoignable \(ConnectionError\)$"):
            self.appeler(*[l.requests.ConnectionError("http://secret")] * 3)

    def test_droits_manquants_ou_refus_un_seul_essai(self):
        for code, erreur in ((403, l.SiteInjoignable), (400, l.DemandeRefusee)):
            with self.assertRaises(erreur):
                self.appeler(mock.Mock(ok=False, status_code=code))
            self.assertEqual(self.post.call_count, 1)

    def test_dates(self):
        le = l.date("2027-01-02T10:00:00.123456+00:00")
        self.appeler(mock.Mock(ok=True, json=dict), le=le)
        self.assertIn(b"2027-01-02T10:00:00.123456+00:00", self.post.call_args.kwargs["data"])
        self.assertIsNone(l.date(None))


if __name__ == "__main__":
    unittest.main()
