import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 11 (Pandas).
 *
 * Questions reprises du formulaire Google R11. Toutes utilisent la fonction obtenir_dataframe()
 * du préambule (affiché replié dans chaque question, exécuté avant le code par la vérification).
 * Trois versions (chimie, biologie, astronomie) : une tentative garde les mêmes données du début à la fin.
 * Vérification (pandas doit être installé) : node scripts/verifier-validations.js r11
 */
const questionnaire: Questionnaire = {
  id: "r11",
  titre: "Rencontre 11 · Pandas",
  seuilReussite: 90,
  consignes: l(
    CONSIGNES_SORTIE,
    "- Toutes les questions utilisent les données de `obtenir_dataframe()`, affichées en tableau au-dessus de chaque question.",
    "- Les données changent d'une tentative à l'autre, mais restent les mêmes du début à la fin.",
  ),
  versions: [
    {
      titre: "Chimie : substances analysées",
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
    {
      titre: "Biologie : animaux observés au parc",
      code: `
import pandas as pd
import numpy as np

def obtenir_dataframe():
    data = {
        'id': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        'espece': ['Lynx', 'Renard', 'Castor', 'Lynx', 'Renard', 'Castor', 'Lynx', np.nan, 'Renard', np.nan],
        'masse': [12.0, 5.5, 20.0, 10.0, 4.0, 25.5, 15.0, 8.0, 6.0, 10.0],
        'age': [7, 2, 6, 9, 3, 5, 9, 11, np.nan, 1]
    }
    return pd.DataFrame(data)
`,
      tableau: {
        expression: "obtenir_dataframe()",
        colonnes: ["id", "espece", "masse", "age"],
        lignes: [
          ["1", "Lynx", "12.0", "7.0"],
          ["2", "Renard", "5.5", "2.0"],
          ["3", "Castor", "20.0", "6.0"],
          ["4", "Lynx", "10.0", "9.0"],
          ["5", "Renard", "4.0", "3.0"],
          ["6", "Castor", "25.5", "5.0"],
          ["7", "Lynx", "15.0", "9.0"],
          ["8", "NaN", "8.0", "11.0"],
          ["9", "Renard", "6.0", "NaN"],
          ["10", "NaN", "10.0", "1.0"],
        ],
      },
    },
    {
      titre: "Astronomie : objets célestes observés",
      code: `
import pandas as pd
import numpy as np

def obtenir_dataframe():
    data = {
        'id': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        'type': ['Etoile', 'Planete', 'Comete', 'Etoile', 'Nebuleuse', 'Asteroide', 'Planete', 'Etoile', 'Comete', np.nan],
        'distance': [8.0, 1.5, 3.0, 12.0, 40.0, 2.0, 5.0, 25.0, 7.0, 5.0],
        'magnitude': [2, 6, 9, 3, 8, 9, np.nan, 6, np.nan, 10]
    }
    return pd.DataFrame(data)
`,
      tableau: {
        expression: "obtenir_dataframe()",
        colonnes: ["id", "type", "distance", "magnitude"],
        lignes: [
          ["1", "Etoile", "8.0", "2.0"],
          ["2", "Planete", "1.5", "6.0"],
          ["3", "Comete", "3.0", "9.0"],
          ["4", "Etoile", "12.0", "3.0"],
          ["5", "Nebuleuse", "40.0", "8.0"],
          ["6", "Asteroide", "2.0", "9.0"],
          ["7", "Planete", "5.0", "NaN"],
          ["8", "Etoile", "25.0", "6.0"],
          ["9", "Comete", "7.0", "NaN"],
          ["10", "NaN", "5.0", "10.0"],
        ],
      },
    },
  ],
  questions: [
    // ─────────────────────────────────────────────────────────────── Explorer
    {
      id: "pd-nunique",
      parVersion: true,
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
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif['espece'].nunique()
print(resultat)
`,
          reponse: "3",
          explication: l(
            "1. Les espèces distinctes sont : Lynx, Renard et Castor.",
            "2. Les valeurs manquantes (`NaN`) ne sont **pas** comptées par `nunique()`.",
            "3. Affichage : `3`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif['type'].nunique()
print(resultat)
`,
          reponse: "5",
          explication: l(
            "1. Les types distincts sont : Etoile, Planete, Comete, Nebuleuse et Asteroide.",
            "2. La valeur manquante (`NaN`) n'est **pas** comptée par `nunique()`.",
            "3. Affichage : `5`.",
          ),
        },
      ],
    },
    {
      id: "pd-unique",
      parVersion: true,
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
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif["espece"].unique())
print(resultat)
`,
          reponse: "4",
          explication: l(
            "1. `unique()` → Lynx, Renard, Castor **et** `nan` (une seule fois).",
            "2. `len(...)` → `4`, alors que `nunique()` donnerait 3.",
            "3. Affichage : `4`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif["type"].unique())
print(resultat)
`,
          reponse: "6",
          explication: l(
            "1. `unique()` → les 5 types **et** `nan`.",
            "2. `len(...)` → `6`, alors que `nunique()` donnerait 5.",
            "3. Affichage : `6`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Filtrer / Trier
    {
      id: "pd-filtre-simple",
      parVersion: true,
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
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif[df_formatif["masse"] < 10])
print(resultat)
`,
          reponse: "4",
          explication: l(
            "1. Les masses strictement inférieures à 10 : 5.5, 4.0, 8.0 et 6.0.",
            "2. Les masses de 10.0 ne sont **pas** < 10.",
            "3. Affichage : `4`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif[df_formatif["distance"] < 5])
print(resultat)
`,
          reponse: "3",
          explication: l(
            "1. Les distances strictement inférieures à 5 : 1.5, 3.0 et 2.0.",
            "2. Les distances de 5.0 ne sont **pas** < 5.",
            "3. Affichage : `3`.",
          ),
        },
      ],
    },
    {
      id: "pd-filtre-et",
      parVersion: true,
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
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif[(df_formatif["espece"] == "Lynx") & (df_formatif["age"] >= 8)])
print(resultat)
`,
          reponse: "2",
          explication: l(
            "1. Les Lynx ont 7, 9 et 9 ans.",
            "2. Seuls les deux Lynx de 9 ans respectent `age >= 8`.",
            "3. Affichage : `2`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = len(df_formatif[(df_formatif["type"] == "Etoile") & (df_formatif["magnitude"] >= 3)])
print(resultat)
`,
          reponse: "2",
          explication: l(
            "1. Les étoiles ont des magnitudes de 2, 3 et 6.",
            "2. Deux d'entre elles respectent `magnitude >= 3`.",
            "3. Affichage : `2`.",
          ),
        },
      ],
    },
    {
      id: "pd-isin-max",
      parVersion: true,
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
        {
          code: `
df_formatif = obtenir_dataframe()
liste = ["Lynx", "Castor"]
m = df_formatif[df_formatif["espece"].isin(liste)]["age"].max()
resultat = df_formatif[df_formatif["age"] == m]
print(resultat["id"].tolist()[0])
`,
          reponse: "4",
          explication: l(
            "1. Les Lynx et les Castors ont 7, 6, 9, 5 et 9 ans : le maximum est 9.",
            "2. Les animaux de 9 ans ont les id 4 et 7.",
            "3. `tolist()[0]` prend le premier.",
            "4. Affichage : `4`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
liste = ["Etoile", "Planete"]
m = df_formatif[df_formatif["type"].isin(liste)]["magnitude"].max()
resultat = df_formatif[df_formatif["magnitude"] == m]
print(resultat["id"].tolist()[0])
`,
          reponse: "2",
          explication: l(
            "1. Les étoiles et les planètes ont les magnitudes 2, 6, 3 et 6 (`NaN` est ignoré) : le maximum est 6.",
            "2. Les objets de magnitude 6 ont les id 2 et 8.",
            "3. `tolist()[0]` prend le premier.",
            "4. Affichage : `2`.",
          ),
        },
      ],
    },
    {
      id: "pd-trier-parcourir",
      parVersion: true,
      notion: "Trier, garder les premières lignes et parcourir",
      lien: "?onglet=pandasordre",
      justification: l(
        "Vérifie que vous savez suivre une chaîne d'opérations : filtrer (`!=`), trier en ordre décroissant",
        "(`ascending=False`), garder 3 lignes (`head(3)`), puis parcourir avec `iterrows()`.",
        "",
        "Attention : une valeur manquante (`NaN`) est différente de la valeur retirée, donc sa ligne est gardée.",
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
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif[df_formatif["espece"] != "Renard"].sort_values(by="age", ascending=False)[["id"]].head(3)
for i, v in resultat.iterrows():
    print(f"{v['id']}", end=" ")
`,
          reponse: "8 7 4",
          acceptees: ["8 4 7"],
          explication: l(
            "1. On retire les Renards. Les lignes sans espèce sont gardées.",
            "2. Tri par âge décroissant : 11 (id 8), puis 9 (id 4 et 7).",
            "3. `head(3)` garde les ids 8, 4 et 7. Les deux ordres des ids à égalité sont acceptés.",
            "4. Affichage : `8 7 4`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif[df_formatif["type"] != "Comete"].sort_values(by="magnitude", ascending=False)[["id"]].head(3)
for i, v in resultat.iterrows():
    print(f"{v['id']}", end=" ")
`,
          reponse: "10 6 5",
          explication: l(
            "1. On retire les comètes. La ligne sans type (id 10) est gardée.",
            "2. Tri par magnitude décroissante : 10 (id 10), 9 (id 6), 8 (id 5).",
            "3. `head(3)` garde les ids 10, 6 et 5.",
            "4. Affichage : `10 6 5`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Sélectionner / Transformer
    {
      id: "pd-selection-colonnes",
      parVersion: true,
      notion: "Sélectionner des colonnes",
      lien: "?onglet=pandasselectionner",
      justification: l(
        "Vérifie que vous savez que `df[[\"col1\", \"col2\"]]` (doubles crochets) garde seulement ces",
        "**colonnes**. Filtrer les lignes avant ne change pas le nombre de colonnes.",
      ),
      variantes: [
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif[df_formatif["id"] > 50][["id", "substance"]]
resultat = len(resultat.columns.tolist())
print(resultat)
`,
          reponse: "2",
          explication: l(
            "1. Le filtre `id > 50` garde certaines **lignes**.",
            "2. `[[\"id\", \"substance\"]]` garde seulement **2 colonnes**.",
            "3. `len(resultat.columns.tolist())` compte les colonnes : `2`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif[df_formatif["id"] > 5][["espece", "masse", "age"]]
resultat = len(resultat.columns.tolist())
print(resultat)
`,
          reponse: "3",
          explication: l(
            "1. Le filtre `id > 5` garde certaines **lignes**.",
            "2. La sélection garde **3 colonnes** : c'est ce que compte `len(resultat.columns.tolist())`.",
            "3. Affichage : `3`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif[df_formatif["id"] > 4][["id", "magnitude"]]
resultat = len(resultat.columns.tolist())
print(resultat)
`,
          reponse: "2",
          explication: l(
            "1. Le filtre `id > 4` garde certaines **lignes**.",
            "2. La sélection garde **2 colonnes** : c'est ce que compte `len(resultat.columns.tolist())`.",
            "3. Affichage : `2`.",
          ),
        },
      ],
    },
    {
      id: "pd-nouvelle-colonne",
      parVersion: true,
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
resultat = len(df_formatif.columns.tolist())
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
        {
          code: `
df_formatif = obtenir_dataframe()
df_formatif["colonne_mystere"] = df_formatif["masse"] >= 15.0
resultat = len(df_formatif.columns.tolist())
print(resultat, end=" ")
resultat = len(df_formatif[df_formatif["colonne_mystere"] == True])
print(resultat)
`,
          reponse: "5 3",
          explication: l(
            "1. Le DataFrame avait 4 colonnes ; on en ajoute une → `5`.",
            "2. Les masses ≥ 15.0 sont 20.0, 25.5 et 15.0 → `3` lignes.",
            "3. Affichage : `5 3`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
df_formatif["colonne_mystere"] = df_formatif["distance"] >= 8.0
resultat = len(df_formatif.columns.tolist())
print(resultat, end=" ")
resultat = len(df_formatif[df_formatif["colonne_mystere"] == True])
print(resultat)
`,
          reponse: "5 4",
          explication: l(
            "1. Le DataFrame avait 4 colonnes ; on en ajoute une → `5`.",
            "2. Les distances ≥ 8.0 sont 8.0, 12.0, 40.0 et 25.0 → `4` lignes.",
            "3. Affichage : `5 4`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Ordre des opérations / Nettoyer
    {
      id: "pd-ordre-head-tri",
      parVersion: true,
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
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif.head(4).sort_values(by="masse", ascending=False)
print(resultat["id"].tolist()[0])
`,
          reponse: "3",
          explication: l(
            "1. `head(4)` garde les id 1 à 4 (masses 12.0, 5.5, 20.0 et 10.0).",
            "2. Le tri décroissant place l'id 3 en premier. L'id 6 (25.5) a été retiré **avant** le tri.",
            "3. Affichage : `3`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
resultat = df_formatif.head(4).sort_values(by="distance", ascending=False)
print(resultat["id"].tolist()[0])
`,
          reponse: "4",
          explication: l(
            "1. `head(4)` garde les id 1 à 4 (distances 8.0, 1.5, 3.0 et 12.0).",
            "2. Le tri décroissant place l'id 4 en premier. L'id 5 (40.0) a été retiré **avant** le tri.",
            "3. Affichage : `4`.",
          ),
        },
      ],
    },
    {
      id: "pd-dropna-count",
      parVersion: true,
      notion: "dropna (avec ou sans subset) et count()",
      lien: "?onglet=pandasnettoyer",
      justification: l(
        "Vérifie trois choses :",
        "",
        "- `dropna(subset=[...])` retire seulement les lignes où **cette colonne** est manquante ;",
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
        {
          code: `
df_formatif = obtenir_dataframe()
df_formatif = df_formatif.dropna(subset=["espece"])
resultat1 = df_formatif['masse'].count()
resultat2 = len(df_formatif)
print(resultat1, end=" ")
print(resultat2, end=" ")

df_formatif = obtenir_dataframe()
df_formatif = df_formatif.dropna()
resultat3 = df_formatif['masse'].count()
resultat4 = len(df_formatif)
print(resultat3, end=" ")
print(resultat4, end=" ")
`,
          reponse: "8 8 7 7",
          explication: l(
            "1. `dropna(subset=[\"espece\"])` retire les id 8 et 10 : il reste 8 lignes, toutes avec une masse → `8 8`.",
            "2. `dropna()` retire aussi l'id 9 (âge manquant) : `7 7`.",
            "3. Affichage : `8 8 7 7`.",
          ),
        },
        {
          code: `
df_formatif = obtenir_dataframe()
df_formatif = df_formatif.dropna(subset=["type"])
resultat1 = df_formatif['distance'].count()
resultat2 = len(df_formatif)
print(resultat1, end=" ")
print(resultat2, end=" ")

df_formatif = obtenir_dataframe()
df_formatif = df_formatif.dropna()
resultat3 = df_formatif['distance'].count()
resultat4 = len(df_formatif)
print(resultat3, end=" ")
print(resultat4, end=" ")
`,
          reponse: "9 9 7 7",
          explication: l(
            "1. `dropna(subset=[\"type\"])` retire l'id 10 : il reste 9 lignes, toutes avec une distance → `9 9`.",
            "2. `dropna()` retire aussi les id 7 et 9 (magnitude manquante) : `7 7`.",
            "3. Affichage : `9 9 7 7`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;
