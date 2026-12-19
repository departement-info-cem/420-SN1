"""Tests de evaluation.py (sans Docker, Google ni Qwen) : python -m unittest test_evaluation"""
import json
import os
import unittest

import evaluation as ev

ICI = os.path.dirname(os.path.abspath(__file__))
TESTS_GRAVITE = ev.charger_tests(os.path.join(ICI, "tests-exercices"), "r02_question_de_gravite")

BON = """masse = 50
GRAVITE_MARS = 3.71
poids = masse * GRAVITE_MARS
print("Masse sur Terre (kg) :", masse)
print("Le poids sur Mars est de", round(poids, 1), "N.")
"""
EN_DUR = """masse = 50
print("Masse sur Terre (kg) :", masse)
print("Le poids sur Mars est de 185.5 N.")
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


def executer(code):
    return ev.executer_tests(code, "r02_question_de_gravite.py", TESTS_GRAVITE, "local", "")


class Statuts(unittest.TestCase):
    def test_parfait(self):
        r = executer(BON)
        self.assertEqual((r.statut, r.reussis, r.total), ("parfait", 3, 3))
        self.assertEqual(r.lignes_erreur, [])

    def test_valeur_en_dur_a_ameliorer(self):
        r = executer(EN_DUR)
        self.assertEqual(r.statut, "a-ameliorer")
        self.assertEqual(r.reussis, 1)

    def test_exception_erreur_avec_ligne(self):
        r = executer(PLANTE)
        self.assertEqual(r.statut, "erreur")
        self.assertEqual(r.lignes_erreur, [2])

    def test_syntaxe_erreur_avec_ligne(self):
        r = executer(SYNTAXE)
        self.assertEqual(r.statut, "erreur")
        self.assertEqual(r.lignes_erreur, [2])

    def test_boucle_infinie_delai(self):
        tests = {"delaiSecondes": 1, "cas": [{"nom": "boucle"}]}
        r = ev.executer_tests(BOUCLE, "boucle.py", tests, "local", "")
        self.assertEqual(r.statut, "erreur")
        self.assertTrue(r.cas[0].delai_depasse)

    def test_ligne_de_depart_modifiee(self):
        code = BON.replace("masse = 50", "m = 50").replace("masse", "m")
        r = executer(code)
        # Le cas de l'énoncé réussit; les cas qui varient « masse = … » échouent (ligne introuvable).
        self.assertEqual(r.statut, "a-ameliorer")
        self.assertEqual([c.reussi for c in r.cas], [True, False, False])

    def test_entree(self):
        tests = {"cas": [{"entree": "4\n", "sortieExacte": "16"}, {"entree": "3\n", "sortieExacte": "9"}]}
        r = ev.executer_tests("n = int(input())\nprint(n * n)\n", "carre.py", tests, "local", "")
        self.assertEqual(r.statut, "parfait")


class Qwen(unittest.TestCase):
    def test_numeroter(self):
        self.assertEqual(ev.numeroter("a\nb"), "1| a\n2| b")

    def test_extraire_json_avec_think(self):
        self.assertEqual(ev.extraire_json('<think>hmm</think>\n```json\n{"a": 1}\n```'), {"a": 1})

    def test_validation_ecarte_hors_bornes(self):
        brut = {
            "lignes": [
                {"ligne": 2, "type": "amelioration", "explication": "Valeur en dur."},
                {"ligne": 99, "type": "erreur", "explication": "Inventée."},
                {"ligne": 2, "type": "amelioration", "explication": "Doublon."},
                {"ligne": 1, "type": "autre", "explication": "Type inconnu."},
            ],
            "notions": [
                {"id": "variables", "etat": "acquise", "justification": "ok"},
                {"id": "inventee", "etat": "acquise", "justification": "?"},
            ],
            "remarque": "Bon début.",
        }
        v = ev.valider_reponse_qwen(brut, 3, ["variables", "operateurs-arithmetiques"])
        self.assertEqual([l["ligne"] for l in v["lignes"]], [2])
        self.assertEqual([n["id"] for n in v["notions"]], ["variables"])

    def test_validation_refuse_sans_remarque(self):
        with self.assertRaises(ValueError):
            ev.valider_reponse_qwen({"lignes": [], "notions": [], "remarque": ""}, 3, [])

    def test_message_contient_code_numerote_et_tests(self):
        r = executer(EN_DUR)
        exo = {"titre": "Gravité", "rencontre": 2, "enonce": "…", "notions": [{"id": "variables", "label": "Variables"}]}
        contenu = ev.message_qwen(exo, EN_DUR, r, None)[1]["content"]
        self.assertIn("1| masse = 50", contenu)
        self.assertIn("1 cas réussis sur 3", contenu)
        self.assertIn("variables : Variables", contenu)

    def test_schema_est_du_json(self):
        json.dumps(ev.SCHEMA_QWEN)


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
    def test_sans_consentement_aucun_texte_ni_notion(self):
        r = executer(PLANTE)
        champs = ev.champs_exercice(2, r, PLANTE, "abc", None)
        self.assertEqual(champs["statut"], "erreur")
        self.assertEqual(champs["remarqueEtat"], "aucune")
        self.assertEqual(champs["notions"], [])
        self.assertEqual(champs["lignes"], [{"ligne": 2, "type": "erreur", "source": "execution"}])

    def test_avec_consentement_texte_seulement_dans_le_brouillon(self):
        r = executer(EN_DUR)
        iag = {"lignes": [{"ligne": 3, "type": "amelioration", "explication": "Le poids est écrit en dur."}],
               "notions": [{"id": "variables", "etat": "a-revoir", "justification": "…"}],
               "remarque": "Utilise la variable."}
        champs = ev.champs_exercice(2, r, EN_DUR, "abc", iag)
        self.assertEqual(champs["remarqueEtat"], "en-attente")
        self.assertEqual(champs["lignes"], [{"ligne": 3, "type": "amelioration", "source": "iag"}])
        self.assertEqual(champs["notions"], [{"id": "variables", "etat": "a-revoir"}])
        self.assertNotIn("explication", json.dumps(champs))
        self.assertEqual(ev.champs_brouillon("abc", iag)["remarque"], "Utilise la variable.")


if __name__ == "__main__":
    unittest.main()
