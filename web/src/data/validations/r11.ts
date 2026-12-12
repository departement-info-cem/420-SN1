import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 11 (Pandas).
 *
 * Questions reprises du formulaire Google R11. Toutes utilisent la fonction obtenir_dataframe()
 * du préambule (affiché replié dans chaque question, exécuté avant le code par la vérification).
 * Une seule variante par question pour l'instant.
 * Vérification (pandas doit être installé) : node scripts/verifier-validations.js r11
 */
const questionnaire: Questionnaire = {
  id: "r11",
  titre: "Rencontre 11 · Pandas",
  seuilReussite: 90,
  consignes: l(
    CONSIGNES_SORTIE,
    "- Toutes les questions utilisent les données de `obtenir_dataframe()`, affichées en tableau au-dessus de chaque question.",
  ),
  preambule: {
    titre: "Données : obtenir_dataframe()",
    code: `
import pandas as pd
import numpy as np

def obtenir_dataframe():
    data = {
        'id': [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
        'substance': ['Eau', 'Acide', 'Eau', 'Base', 'Acide', 'Ethanol', 'Base', 'Eau', 'Acide', np.nan],
        'ph': [7.0, 3.5, 7.0, 11.2, 2.1, 5.8, 12.5, 7.1, 3.0, 8.2],
        'temp': [20, 25, 20, 22, 30, 18, 22, 19, np.nan, 24]
    }
    return pd.DataFrame(data)
`,
    // Tel qu'affiché par Pandas : temp contient un NaN, donc toute la colonne est en float (20.0).
    tableau: {
      expression: "obtenir_dataframe()",
      colonnes: ["id", "substance", "ph", "temp"],
      lignes: [
        ["10", "Eau", "7.0", "20.0"],
        ["20", "Acide", "3.5", "25.0"],
        ["30", "Eau", "7.0", "20.0"],
        ["40", "Base", "11.2", "22.0"],
        ["50", "Acide", "2.1", "30.0"],
        ["60", "Ethanol", "5.8", "18.0"],
        ["70", "Base", "12.5", "22.0"],
        ["80", "Eau", "7.1", "19.0"],
        ["90", "Acide", "3.0", "NaN"],
        ["100", "NaN", "8.2", "24.0"],
      ],
    },
  },
  questions: [
    // ─────────────────────────────────────────────────────────────── Explorer
    {
      id: "pd-nunique",
      notion: "Compter les valeurs distinctes avec nunique()",
      lien: "?onglet=pandasgrouper",
      justification: l(
        "Vérifie que vous savez que `nunique()` compte les valeurs **distinctes** d'une colonne,",
        "**sans** compter les valeurs manquantes (`NaN`).",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif['substance'].nunique()
print(resultat)
`,
          reponse: "4",
          explication: l(
            "1. Les substances distinctes sont : Eau, Acide, Base, Ethanol.",
            "2. La valeur manquante (`np.nan`) n'est **pas** comptée par `nunique()`.",
            "3. Affichage : `4`.",
          ),
        },
      ],
    },
    {
      id: "pd-unique",
      notion: "unique() et les valeurs manquantes",
      lien: "?onglet=pandasgrouper",
      justification: l(
        "Vérifie la différence avec la question précédente : `unique()` retourne les valeurs distinctes",
        "**y compris** `NaN`. Sa longueur peut donc différer de `nunique()`.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif["substance"].unique())
print(resultat)
`,
          reponse: "5",
          explication: l(
            "1. `unique()` → Eau, Acide, Base, Ethanol **et** `nan`.",
            "2. `len(...)` → `5` (contre 4 avec `nunique()`, qui ignore `NaN`).",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Filtrer / Trier
    {
      id: "pd-filtre-simple",
      notion: "Filtrer les lignes avec une condition",
      lien: "?onglet=pandasfiltrer",
      justification: l(
        "Vérifie que vous savez filtrer un DataFrame avec `df[condition]` et compter les lignes gardées avec `len()`.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif[df_formatif["ph"] < 7])
print(resultat)
`,
          reponse: "4",
          explication: l(
            "1. Les pH strictement inférieurs à 7 : 3.5, 2.1, 5.8 et 3.0.",
            "2. Les pH de 7.0 ne sont **pas** < 7.",
            "3. Affichage : `4`.",
          ),
        },
      ],
    },
    {
      id: "pd-filtre-et",
      notion: "Filtrer avec deux conditions (&)",
      lien: "?onglet=pandasfiltrer",
      justification: l(
        "Vérifie que vous savez combiner deux conditions avec `&` (chacune entre parenthèses) :",
        "une ligne est gardée seulement si **les deux** conditions sont vraies.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif[(df_formatif["substance"] == "Eau") & (df_formatif["temp"] >= 20)])
print(resultat)
`,
          reponse: "2",
          explication: l(
            "1. Les lignes d'Eau ont des températures de 20, 20 et 19.",
            "2. Seules les deux lignes à 20 respectent `temp >= 20`.",
            "3. Affichage : `2`.",
          ),
        },
      ],
    },
    {
      id: "pd-isin-max",
      notion: "Filtrer avec isin(), puis chercher le maximum",
      lien: "?onglet=pandasfiltrer",
      justification: l(
        "Vérifie que vous savez enchaîner les étapes : filtrer avec `isin(liste)`, calculer un maximum,",
        "puis retrouver la ou les lignes qui ont cette valeur. `tolist()[0]` prend la **première** d'entre elles.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
liste = ["Eau", "Base", "Ethanol"]
m = df_formatif[df_formatif["substance"].isin(liste)]["temp"].max()
resultat = df_formatif[df_formatif["temp"] == m]
print(resultat["id"].tolist()[0])
`,
          reponse: "40",
          explication: l(
            "1. Lignes d'Eau, de Base ou d'Ethanol : températures 20, 20, 22, 18, 22 et 19.",
            "2. `m` → la plus grande : 22.",
            "3. Les lignes à 22 °C ont les id 40 et 70 ; `tolist()[0]` prend la première : `40`.",
          ),
        },
      ],
    },
    {
      id: "pd-trier-parcourir",
      notion: "Trier, garder les premières lignes et parcourir",
      lien: "?onglet=pandasordre",
      justification: l(
        "Vérifie que vous savez suivre une chaîne d'opérations : filtrer (`!=`), trier en ordre décroissant",
        "(`ascending=False`), garder 3 lignes (`head(3)`), puis parcourir avec `iterrows()`.",
        "",
        "Attention : une substance manquante (`NaN`) est bien différente de `\"Acide\"`, donc cette ligne est gardée.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif[df_formatif["substance"] != "Acide"].sort_values(by="temp", ascending=False)[["id"]].head(3)
for i, v in resultat.iterrows():
    print(f"{v['id']}", end=" ")
`,
          reponse: "100 70 40",
          acceptees: ["100 40 70"],
          explication: l(
            "1. On retire les Acides. La ligne id 100 (substance manquante) est gardée, car `NaN != \"Acide\"` est vrai.",
            "2. Tri par température décroissante : 24 (id 100), 22 (id 40 et 70), 20, 20, 19, 18.",
            "3. `head(3)` garde les ids 100, 40 et 70. Les ids 40 et 70 sont à égalité (22) : leur ordre n'est pas garanti, les deux ordres sont acceptés.",
            "4. Affichage : `100 70 40` (ou `100 40 70`).",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Sélectionner / Transformer
    {
      id: "pd-selection-colonnes",
      notion: "Sélectionner des colonnes",
      lien: "?onglet=pandasselectionner",
      justification: l(
        "Vérifie que vous savez que `df[[\"id\", \"substance\"]]` (doubles crochets) garde seulement ces",
        "**colonnes**. Filtrer les lignes avant ne change pas le nombre de colonnes.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif[df_formatif["id"] > 50][["id", "substance"]]
resultat = len(resultat.columns.to_list())
print(resultat)
`,
          reponse: "2",
          explication: l(
            "1. Le filtre `id > 50` garde certaines **lignes**.",
            "2. `[[\"id\", \"substance\"]]` garde seulement **2 colonnes**.",
            "3. `len(resultat.columns.to_list())` compte les colonnes : `2`.",
          ),
        },
      ],
    },
    {
      id: "pd-nouvelle-colonne",
      notion: "Ajouter une colonne calculée",
      lien: "?onglet=pandastransformer",
      justification: l(
        "Vérifie que vous savez qu'affecter `df[\"nouvelle\"] = ...` **ajoute** une colonne, et qu'une",
        "comparaison sur une colonne donne une colonne de booléens (`True` / `False`).",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
df_formatif["colonne_mystere"] = df_formatif["ph"] >= 11.2
resultat = len(df_formatif.columns.to_list())
print(resultat, end=" ")
resultat = len(df_formatif[df_formatif["colonne_mystere"] == True])
print(resultat)
`,
          reponse: "5 2",
          explication: l(
            "1. Le DataFrame avait 4 colonnes ; on en ajoute une → `5`.",
            "2. `colonne_mystere` vaut `True` quand le pH est ≥ 11.2 : 11.2 et 12.5 → `2` lignes.",
            "3. Affichage : `5 2`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Ordre des opérations / Nettoyer
    {
      id: "pd-ordre-head-tri",
      notion: "Ordre des opérations : head() avant ou après le tri",
      lien: "?onglet=pandasordre",
      justification: l(
        "Vérifie que vous savez que `head(n)` garde les `n` lignes **du haut, dans l'ordre actuel** :",
        "si on coupe avant de trier, on trie seulement les premières lignes du fichier.",
        "Le résultat est faux, mais aucune erreur n'est affichée.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif.head(4).sort_values(by="ph", ascending=False)
print(resultat["id"].tolist()[0])
`,
          reponse: "40",
          explication: l(
            "1. `head(4)` garde les 4 premières lignes : id 10, 20, 30 et 40 (pH 7.0, 3.5, 7.0 et 11.2).",
            "2. Le tri décroissant sur `ph` place l'id 40 (pH 11.2) en premier.",
            "3. Affichage : `40`. Attention : le pH le plus élevé du DataFrame est 12.5 (id 70), mais cette ligne a été retirée par `head(4)` **avant** le tri.",
          ),
        },
      ],
    },
    {
      id: "pd-dropna-count",
      notion: "dropna (avec ou sans subset) et count()",
      lien: "?onglet=pandasnettoyer",
      justification: l(
        "Vérifie trois choses :",
        "",
        "- `dropna(subset=[\"substance\"])` retire seulement les lignes où **cette colonne** est manquante ;",
        "- `dropna()` retire les lignes où **n'importe quelle** colonne est manquante ;",
        "- `count()` compte les valeurs **non manquantes** d'une colonne, alors que `len()` compte les lignes.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
df_formatif = df_formatif.dropna(subset=["substance"])
resultat1 = df_formatif['ph'].count()
resultat2 = len(df_formatif)
print(resultat1, end=" ")
print(resultat2, end=" ")

df_formatif = obtenir_dataframe()
df_formatif = df_formatif.dropna()
resultat3 = df_formatif['ph'].count()
resultat4 = len(df_formatif)
print(resultat3, end=" ")
print(resultat4, end=" ")
`,
          reponse: "9 9 8 8",
          explication: l(
            "1. `dropna(subset=[\"substance\"])` retire la ligne id 100 (substance manquante) : il reste 9 lignes, et aucun pH n'y est manquant → `9 9`.",
            "2. `dropna()` retire aussi la ligne id 90 (température manquante) : il reste 8 lignes → `8 8`.",
            "3. Affichage : `9 9 8 8`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;
