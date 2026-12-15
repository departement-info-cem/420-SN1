import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 9 (if compact, compréhension de liste).
 * Les questions sur les ensembles sont passées en R03, celles sur les dictionnaires en R05.
 *
 * Questions reprises du formulaire Google R09 (celles sur les tuples seuls sont passées en R03),
 * plus celle sur le `if` compact (auparavant dans le formulaire R04).
 * Une seule variante par question pour l'instant.
 * Vérification : node scripts/verifier-validations.js r09
 */
const questionnaire: Questionnaire = {
  id: "r09",
  titre: "Rencontre 9 · Fichiers et graphiques",
  seuilReussite: 90,
  consignes: CONSIGNES_SORTIE,
  questions: [
    // ─────────────────────────────────────────────────────────────── Révision et if compact
    {
      id: "if-compact",
      notion: "if compact (expression conditionnelle)",
      lien: "?onglet=compacte",
      justification: l(
        "Vérifie que vous savez lire la forme compacte `valeur_si_vrai if condition else valeur_si_faux` :",
        "la condition est au **milieu**, et la valeur retenue dépend de son résultat.",
      ),
      variantes: [
        {
          code: `
a = 2
resultat = "a" if a >= 5 else "b"
print(resultat)
`,
          reponse: "b",
          explication: l(
            "1. La condition `a >= 5` → `2 >= 5` → `False`.",
            "2. On prend donc la valeur après `else` : `\"b\"`.",
            "3. Affichage (sans guillemets) : `b`.",
          ),
        },
      ],
    },
    {
      id: "for-liste-tranche",
      notion: "Parcourir une liste et une tranche",
      lien: "/cours/rencontre2?onglet=liste",
      justification: l(
        "Révision essentielle : vérifie que vous savez parcourir une liste avec `for x in liste` et qu'une",
        "**tranche** `liste[2:5]` va de l'indice 2 **inclus** à l'indice 5 **exclu**.",
      ),
      variantes: [
        {
          code: `
l0 = ["x","y","z"]
l1 = ["a","b","c","d","e"]

for x in l0 :
    print(x, end=" ")

for x in l1[2:5] :
    print(x, end=" ")
`,
          reponse: "x y z c d e",
          explication: l(
            "1. Première boucle : affiche `x y z`.",
            "2. `l1[2:5]` → les indices 2, 3 et 4 → `[\"c\", \"d\", \"e\"]`.",
            "3. Deuxième boucle : affiche `c d e`. Affichage : `x y z c d e`.",
          ),
        },
      ],
    },
    {
      id: "listes-imbriquees-for",
      notion: "Parcourir une liste de listes",
      lien: "/cours/rencontre2?onglet=liste",
      justification: l(
        "Révision : vérifie que vous savez accéder à une liste de listes avec deux indices, et la parcourir",
        "avec deux boucles imbriquées (une pour les sous-listes, une pour leurs éléments).",
      ),
      variantes: [
        {
          code: `
l3 = [[1,2],[3,4,5],[6,7]]

print(l3[0][0], end=" ")
print(l3[2][1], end=" ")

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x, end=" ")
`,
          reponse: "1 7 1 2 6 7",
          explication: l(
            "1. `l3[0][0]` → `1` ; `l3[2][1]` → `[6, 7][1]` → `7`.",
            "2. La boucle garde seulement les sous-listes de longueur 2 : `[1, 2]` et `[6, 7]` (`[3, 4, 5]` en a 3).",
            "3. Elle affiche leurs éléments : `1 2 6 7`. Affichage : `1 7 1 2 6 7`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Compréhension de liste
    {
      id: "comprehension-liste",
      notion: "Compréhension de liste avec condition",
      lien: "?onglet=listcomp",
      justification: l(
        "Vérifie que vous savez lire `[expression for x in liste if condition]` : on garde seulement les `x`",
        "qui respectent la condition, puis on ajoute à la nouvelle liste le résultat de l'**expression**.",
      ),
      variantes: [
        {
          code: `
l1 = [0,1,2,3,4,5,6,7,8,9,10]

l2 = [x * 2 for x in l1 if x % 2 == 0]

for x in l2 :
    print(x, end=" ")
`,
          reponse: "0 4 8 12 16 20",
          explication: l(
            "1. La condition `x % 2 == 0` garde les nombres pairs : 0, 2, 4, 6, 8, 10.",
            "2. L'expression `x * 2` les double : 0, 4, 8, 12, 16, 20.",
            "3. Affichage : `0 4 8 12 16 20`.",
          ),
        },
      ],
    },

  ],
};

export default questionnaire;
