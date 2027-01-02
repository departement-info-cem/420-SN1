"""Fichiers de réponses .md, seulement « Remis » (correcteur.py) : python -m unittest test_fichiers_reponses"""
import unittest
from unittest import mock

import correcteur as c

CATALOGUE = {
    "r01_expressions": {"rencontre": 1, "notions": [], "enonce": "Écrivez vos réponses dans `r01_expressions.md`."},
    "r05_cible": {"rencontre": 5, "notions": [], "enonce": "📁 `r05_cible.py`"},
}


class ExerciceDuFichier(unittest.TestCase):
    def test_md_demande_par_l_enonce(self):
        self.assertEqual(c.exercice_du_fichier(CATALOGUE, "R01_Expressions.md"), ("r01_expressions", CATALOGUE["r01_expressions"]))

    def test_md_d_un_exercice_python_ignore(self):
        self.assertEqual(c.exercice_du_fichier(CATALOGUE, "r05_cible.md"), ("r05_cible", None))

    def test_python_inchange(self):
        self.assertEqual(c.exercice_du_fichier(CATALOGUE, "r05_cible.py"), ("r05_cible", CATALOGUE["r05_cible"]))


class Traiter(unittest.TestCase):
    """Parcours complet d'un push, avec GitHub, Firestore, l'exécution et Qwen remplacés."""

    def traiter(self, chemin: str, contenu: str, depart: str | None = None, ecrit=(True,)):
        correcteur = c.Correcteur.__new__(c.Correcteur)
        correcteur.cfg, correcteur.db = mock.Mock(mode_execution="local", image=""), mock.Mock()
        correcteur.catalogue, correcteur.rencontres, correcteur.solutionnaire = CATALOGUE, {}, mock.Mock()
        correcteur.solutionnaire.regles.return_value = None
        correcteur.fichier_depart = lambda depot, ch: depart
        message = {"depot": "org/depot", "sha": "abc1234", "commitLe": "2027-02-01T10:00:00Z", "fichiers": [chemin],
                   "etudiants": [{"uid": "u1", "identifiant": "i1"}]}
        with (mock.patch.object(c, "groupe_etudiant", return_value="g1"),
              mock.patch.object(c, "consentement_iag", return_value=True),  # a consenti à la rétroaction IAG
              mock.patch.object(c, "lire_fichier_github", return_value=contenu),
              mock.patch.object(c, "signaler_suivi"), mock.patch.object(c, "retirer_marque"),
              mock.patch.object(c, "ecrire_resultat", side_effect=ecrit) as ecrire,
              mock.patch.object(c.ev, "executer_programme", return_value=c.ev.ResultatExecution("ok", "", "")) as executer,
              mock.patch.object(c, "demander_qwen", return_value=None) as qwen):
            correcteur.traiter(message, "test")
        return ecrire, executer, qwen

    def test_md_remis_sans_execution_ni_iag_malgre_le_consentement(self):
        ecrire, executer, qwen = self.traiter("R01/r01_expressions.md", "1. 0.125")
        executer.assert_not_called()
        qwen.assert_not_called()
        champs, brouillon = ecrire.call_args.args[4:6]
        self.assertTrue(champs["remis"])
        self.assertIsNone(champs["statut"])
        self.assertIsNone(champs["codeEtudiant"])
        self.assertFalse(champs["iagEnAttente"])
        self.assertEqual(champs["chemin"], "R01/r01_expressions.md")
        self.assertIsNone(brouillon)

    def test_md_identique_au_fichier_de_depart_ou_vide_ignore(self):
        self.traiter("R01/r01_expressions.md", "# R01\n", "# R01")[0].assert_not_called()
        self.traiter("R01/r01_expressions.md", "\n")[0].assert_not_called()

    def test_python_toujours_execute_et_corrige(self):
        ecrire, executer, qwen = self.traiter("R05/r05_cible.py", "print(1)")
        executer.assert_called_once()
        qwen.assert_called_once()
        ecrire.assert_called_once()

    def test_consentement_retire_pendant_l_analyse(self):
        ecrire = self.traiter("R05/r05_cible.py", "print(1)", ecrit=("retire", True))[0]
        premier, second = ecrire.call_args_list
        self.assertTrue(premier.args[8])  # consenti : relu dans la transaction
        champs, brouillon = second.args[4:6]
        self.assertTrue(champs["remis"])
        for cle in ("statut", "execution", "codeEtudiant"):
            self.assertIsNone(champs[cle])
        self.assertEqual(champs["solutionPossible"], c.firestore.DELETE_FIELD)
        self.assertEqual((champs["notions"], champs["lignes"], champs["remarqueEtat"]), ([], [], "aucune"))
        self.assertIsNone(brouillon)


if __name__ == "__main__":
    unittest.main()
