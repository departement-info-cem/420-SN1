"""Tests de evaluation.py (sans Docker, Google ni Qwen) : python -m unittest test_evaluation"""
import json
import os
import unittest

import evaluation as ev

ICI = os.path.dirname(os.path.abspath(__file__))

BON = """masse = 50
GRAVITE_MARS = 3.71
poids = masse * GRAVITE_MARS
print("Masse sur Terre (kg) :", masse)
print("Le poids sur Mars est de", round(poids, 1), "N.")
"""
PLANTE = """masse = 50
poids = masse * gravite
print(poids)
"""
SYNTAXE = """masse = 50
print("poids" masse)
"""
BOUCLE = """masse = 50
while True:
    pass
"""
SAISIE = """n = int(input("Nombre : "))
print(n * n)
"""


def executer(code, delai=ev.DELAI_EXECUTION):
    return ev.executer_programme(code, "r02_question_de_gravite.py", "local", "", delai)


class Execution(unittest.TestCase):
    def test_ok(self):
        r = executer(BON)
        self.assertEqual(r.etat, "ok")
        self.assertIn("185.5", r.sortie)
        self.assertFalse(r.plante)

    def test_exception_avec_ligne(self):
        r = executer(PLANTE)
        self.assertEqual((r.etat, r.ligne_erreur), ("erreur", 2))
        self.assertTrue(r.plante)

    def test_syntaxe_avec_ligne(self):
        r = executer(SYNTAXE)
        self.assertEqual((r.etat, r.ligne_erreur), ("erreur", 2))

    def test_boucle_infinie_delai(self):
        r = executer(BOUCLE, delai=1)
        self.assertEqual(r.etat, "delai")
        self.assertTrue(r.plante)

    def test_input_sans_saisie_n_est_pas_une_erreur(self):
        r = executer(SAISIE)
        self.assertEqual(r.etat, "saisie")
        self.assertFalse(r.plante)


def reponse(statut="parfait", lignes=(), remarque="Bon travail."):
    return {"statut": statut, "lignes": list(lignes), "notions": [{"id": "variables", "etat": "acquise", "justification": "ok"}],
            "remarque": remarque}


class Qwen(unittest.TestCase):
    def test_numeroter(self):
        self.assertEqual(ev.numeroter("a\nb"), "1| a\n2| b")

    def test_extraire_json_avec_think(self):
        self.assertEqual(ev.extraire_json('<think>hmm</think>\n```json\n{"a": 1}\n```'), {"a": 1})

    def test_validation_ecarte_hors_bornes(self):
        brut = reponse("a-ameliorer", [
            {"ligne": 2, "type": "amelioration", "explication": "Valeur en dur."},
            {"ligne": 99, "type": "erreur", "explication": "Inventée."},
            {"ligne": 2, "type": "amelioration", "explication": "Doublon."},
            {"ligne": 1, "type": "autre", "explication": "Type inconnu."},
        ])
        brut["notions"].append({"id": "inventee", "etat": "acquise", "justification": "?"})
        v = ev.valider_reponse_qwen(brut, 3, ["variables", "operateurs-arithmetiques"])
        self.assertEqual([l["ligne"] for l in v["lignes"]], [2])
        self.assertEqual([n["id"] for n in v["notions"]], ["variables"])
        self.assertEqual(v["statut"], "a-ameliorer")

    def test_validation_refuse_sans_remarque_ou_sans_statut(self):
        with self.assertRaises(ValueError):
            ev.valider_reponse_qwen(reponse(remarque=""), 3, [])
        with self.assertRaises(ValueError):
            ev.valider_reponse_qwen({**reponse(), "statut": "genial"}, 3, [])

    def test_programme_qui_plante_toujours_erreur(self):
        v = ev.valider_reponse_qwen(reponse("parfait"), 3, ["variables"], executer(PLANTE))
        self.assertEqual(v["statut"], "erreur")
        v = ev.valider_reponse_qwen(reponse("a-ameliorer"), 3, ["variables"], executer(BOUCLE, delai=1))
        self.assertEqual(v["statut"], "erreur")

    def test_saisie_ne_force_pas_erreur(self):
        v = ev.valider_reponse_qwen(reponse("parfait"), 3, ["variables"], executer(SAISIE))
        self.assertEqual(v["statut"], "parfait")

    def test_parfait_incoherent_avec_les_lignes(self):
        ok = executer(BON)
        amelioration = [{"ligne": 3, "type": "amelioration", "explication": "Constante."}]
        erreur = [{"ligne": 3, "type": "erreur", "explication": "Faux."}]
        self.assertEqual(ev.valider_reponse_qwen(reponse("parfait", amelioration), 5, ["variables"], ok)["statut"], "a-ameliorer")
        self.assertEqual(ev.valider_reponse_qwen(reponse("parfait", erreur), 5, ["variables"], ok)["statut"], "erreur")
        self.assertEqual(ev.valider_reponse_qwen(reponse("parfait"), 5, ["variables"], ok)["statut"], "parfait")

    def test_message_contient_code_numerote_et_execution(self):
        exo = {"titre": "Gravité", "rencontre": 2, "enonce": "…", "notions": [{"id": "variables", "label": "Variables"}]}
        contenu = ev.message_qwen(exo, PLANTE, executer(PLANTE), None)[1]["content"]
        self.assertIn("1| masse = 50", contenu)
        self.assertIn("PLANTE", contenu)
        self.assertIn("Ligne de l'erreur : 2", contenu)
        self.assertIn("variables : Variables", contenu)
        self.assertIn("185.5", ev.message_qwen(exo, BON, executer(BON), None)[1]["content"])

    def test_schema_exige_le_statut(self):
        json.dumps(ev.SCHEMA_QWEN)
        self.assertIn("statut", ev.SCHEMA_QWEN["required"])


REGLES = """# Règles
Intro ignorée.

## Format
- ignoré

## Règles générales

### Ce qu'on évalue
- Règle générale A.

```python
## pas un titre (dans un bloc de code)
```

## Règles par rencontres

### Rencontre 2
- Pas de boucles.

### Rencontre 10
- NumPy.

## Règles par exercices

### `r03_min_max`
- Docstring exigé.
"""


class Regles(unittest.TestCase):
    def test_analyse(self):
        r = ev.analyser_regles(REGLES)
        self.assertIn("Règle générale A.", r["generales"])
        self.assertIn("## pas un titre", r["generales"])
        self.assertNotIn("ignoré", r["generales"])
        self.assertEqual(sorted(r["rencontres"]), [2, 10])
        self.assertEqual(r["rencontres"][2], "- Pas de boucles.")
        self.assertEqual(r["exercices"], {"r03_min_max": "- Docstring exigé."})

    def test_applicables(self):
        r = ev.analyser_regles(REGLES)
        texte = ev.regles_applicables(r, 3, "r03_min_max")
        self.assertIn("Règle générale A.", texte)
        self.assertIn("Docstring exigé.", texte)
        self.assertNotIn("Pas de boucles.", texte)  # règle de la rencontre 2 seulement
        self.assertIsNone(ev.regles_applicables(None, 2, "x"))

    def test_fichier_du_solutionnaire(self):
        chemin = os.path.join(ICI, "..", "..", "420-SN1-prof", "exercices", "code_solution", "regles-correction.md")
        if not os.path.isfile(chemin):
            self.skipTest("dépôt 420-SN1-prof absent")
        with open(chemin, encoding="utf-8") as f:
            r = ev.analyser_regles(f.read())
        self.assertTrue(r["generales"])
        self.assertIn(4, r["rencontres"])
        self.assertIn("r03_min_max", r["exercices"])

    def test_notions_vues(self):
        rencontres = {
            "2": {"titre": "Listes", "sujets": ["Liste (list)"], "facultatifs": ["Matplotlib"]},
            "4": {"titre": "Conditions", "sujets": ["if", "while"], "facultatifs": []},
            "6": {"titre": "TP1", "sujets": [], "facultatifs": []},
            "5": {"titre": "Boucles", "sujets": ["for / range"], "facultatifs": []},
        }
        texte = ev.notions_vues(rencontres, 4)
        vues, futures = texte.split("PAS ENCORE VUES")
        self.assertIn("Rencontre 2", vues)
        self.assertIn("facultatif : Matplotlib", vues)
        self.assertIn("while", vues)
        self.assertIn("for / range", futures)
        self.assertNotIn("TP1", texte)
        self.assertIsNone(ev.notions_vues({}, 4))


class Documents(unittest.TestCase):
    def test_sans_consentement_remis_sans_verification(self):
        champs = ev.champs_exercice(2, None, PLANTE, "abc", None)
        self.assertTrue(champs["remis"])
        # None = retiré par l'appelant : ni statut, ni exécution, ni code conservé.
        self.assertIsNone(champs["statut"])
        self.assertIsNone(champs["execution"])
        self.assertIsNone(champs["codeEtudiant"])
        self.assertEqual(champs["remarqueEtat"], "aucune")
        self.assertEqual(champs["notions"], [])
        self.assertEqual(champs["lignes"], [])

    def test_avec_consentement_ligne_de_l_exception(self):
        champs = ev.champs_exercice(2, executer(PLANTE), PLANTE, "abc", None)
        self.assertEqual(champs["execution"], {"etat": "erreur", "ligne": 2})
        self.assertEqual(champs["lignes"], [{"ligne": 2, "type": "erreur", "source": "execution"}])
        self.assertEqual(champs["codeEtudiant"], PLANTE)

    def test_avec_consentement_statut_iag_et_texte_seulement_dans_le_brouillon(self):
        iag = {"statut": "a-ameliorer",
               "lignes": [{"ligne": 3, "type": "amelioration", "explication": "Le poids est écrit en dur."}],
               "notions": [{"id": "variables", "etat": "a-revoir", "justification": "…"}],
               "remarque": "Utilise la variable."}
        champs = ev.champs_exercice(2, executer(BON), BON, "abc", iag)
        self.assertEqual(champs["statut"], "a-ameliorer")
        self.assertEqual(champs["execution"], {"etat": "ok"})
        self.assertEqual(champs["remarqueEtat"], "en-attente")
        self.assertEqual(champs["lignes"], [{"ligne": 3, "type": "amelioration", "source": "iag"}])
        self.assertEqual(champs["notions"], [{"id": "variables", "etat": "a-revoir"}])
        self.assertNotIn("explication", json.dumps(champs))
        self.assertEqual(ev.champs_brouillon("abc", iag)["remarque"], "Utilise la variable.")

    def test_correction_de_l_enseignant_gardee_seulement_pour_la_meme_version_et_avec_consentement(self):
        ancien = {"correctionEnseignant": {"commitSha": "abc", "statut": "parfait", "notions": {}}}
        self.assertEqual(ev.correction_a_garder(ancien, {"commitSha": "abc", "codeEtudiant": BON})["statut"], "parfait")
        self.assertIsNone(ev.correction_a_garder(ancien, {"commitSha": "def", "codeEtudiant": BON}))
        self.assertIsNone(ev.correction_a_garder(ancien, {"commitSha": "abc", "codeEtudiant": None}))
        self.assertIsNone(ev.correction_a_garder({}, {"commitSha": "abc", "codeEtudiant": BON}))


if __name__ == "__main__":
    unittest.main()
